// Every item in the game. The database stores the key and the rarity of each copy, so tuning an item here changes
// every copy of it, except its rarity. ITEMS.md explains all of this.
import type { Loadout } from './rules.js';

// Places on the body. Adding one also needs a migration, because the database checks these names.
export const SLOTS = ['head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2', 'usable'] as const; // usable: one item that does something when you press a button
export type Slot = (typeof SLOTS)[number];
export type ItemType = 'head' | 'chest' | 'hands' | 'feet' | 'weapon' | 'shield' | 'accessory' | 'usable';
// What gear can do besides adding stats. These work in dungeons only, and add up when several pieces have the same one.
export const NO_PERKS = {
  leech: 0,  // health back with each sword hit
  thorns: 0, // damage to a beetle that hits you or your shield. Its shell does not help
  crit: 0,   // chance that a sword hit does double damage
  xp: 0,     // share of extra XP
  heal: 0,   // share of full health that beating a beetle gives back, on top of the usual
  hearts: 0, // extra health from each heart
  regen: 0,  // health every 10 seconds
  revive: 0, // above 0: get up again after falling, once per dungeon
  slay: 0,   // above 0: any monster falls to one sword hit
};
export type Perks = typeof NO_PERKS;
// From worst to best. Adding one also needs a migration, because the database checks these names.
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
// How strong bonuses are, in percent of the numbers in ITEMS. First guesses.
export const POWER: Record<Rarity, number> = { common: 100, uncommon: 110, rare: 120, epic: 135, legendary: 150 };
// What a usable item does, in the arena too. heal: the share of full health it gives back. court: takes you to the courtyard of the castle, from the forest. wait: ticks until it is ready again.
export type Use = { heal?: number; court?: boolean; wait: number };
export type ItemKind = { name: string; type: ItemType; rarity: Rarity; hp?: number; atk?: number; def?: number; speed?: number; endless?: boolean; phase?: boolean; use?: Use; chest?: false } & Partial<Perks>;
export type Item = { id: string; key: string; rarity: Rarity; slot: Slot | null }; // slot: where it is worn, null in the backpack
export type RunItem = Item & { found?: boolean }; // found: picked up in the current dungeon, so not saved yet
export type Gear = Partial<Record<Slot, string>>; // the item key worn in each slot
export type GearRarity = Partial<Record<Slot, Rarity>>; // and the rarity of that copy
export type Character = {
  id: string; name: string; level: number; xp: number; gold: number; items: Item[];
  wins: number; losses: number; draws: number;
};

export const slotsFor = (type: ItemType): Slot[] => (type === 'accessory' ? ['accessory1', 'accessory2'] : [type]);

// Starter gear adds nothing to stats, so a new character fights as before, apart from the potion.
// rarity: what a new copy gets. The bonuses here are for a common copy, and rarer ones get more: see itemStats.
// chest: false keeps it out of dungeon chests. How often they hold the others follows from the bonuses: see luckOf.
// The other numbers are first guesses. For scale, one level is worth 12 health, 2 attack and 2 defense.
export const ITEMS: Record<string, ItemKind> = {
  'training-sword': { name: 'Training sword', type: 'weapon', rarity: 'common', chest: false },
  'iron-sword': { name: 'Iron sword', type: 'weapon', rarity: 'common', atk: 2 },
  'steel-sword': { name: 'Steel sword', type: 'weapon', rarity: 'epic', atk: 4 },
  'wooden-shield': { name: 'Wooden shield', type: 'shield', rarity: 'common', chest: false },
  'iron-shield': { name: 'Iron shield', type: 'shield', rarity: 'common', def: 1 },
  'leather-cap': { name: 'Leather cap', type: 'head', rarity: 'common', hp: 2 },
  'iron-helm': { name: 'Iron helm', type: 'head', rarity: 'common', def: 1 },
  'leather-armor': { name: 'Leather vest', type: 'chest', rarity: 'common', def: 1 },
  'iron-armor': { name: 'Iron chestplate', type: 'chest', rarity: 'common', def: 3 },
  'leather-gloves': { name: 'Leather gloves', type: 'hands', rarity: 'common', hp: 2 },
  'iron-gauntlets': { name: 'Iron gauntlets', type: 'hands', rarity: 'common', atk: 1 },
  'leather-boots': { name: 'Leather boots', type: 'feet', rarity: 'common', hp: 2 },
  'iron-boots': { name: 'Iron boots', type: 'feet', rarity: 'common', def: 1 },
  'power-ring': { name: 'Ring of power', type: 'accessory', rarity: 'rare', atk: 1 },
  'guard-amulet': { name: 'Guard amulet', type: 'accessory', rarity: 'rare', def: 1 },
  'health-charm': { name: 'Health charm', type: 'accessory', rarity: 'uncommon', hp: 6 },
  // Gear with a twist: an effect, or a price to pay.
  'bone-sword': { name: 'Bone sword', type: 'weapon', rarity: 'uncommon', atk: 3, def: -1 },
  'golden-sword': { name: 'Golden sword', type: 'weapon', rarity: 'rare', atk: 1, xp: 0.25 },
  'assassin-blade': { name: "Assassin's blade", type: 'weapon', rarity: 'rare', atk: 1, crit: 0.25 },
  'vampire-blade': { name: 'Vampire blade', type: 'weapon', rarity: 'epic', atk: 2, leech: 2 },
  'cursed-greatsword': { name: 'Cursed greatsword', type: 'weapon', rarity: 'epic', atk: 8, hp: -10 },
  'spiked-shield': { name: 'Spiked shield', type: 'shield', rarity: 'uncommon', def: 1, thorns: 5 },
  'tower-shield': { name: 'Tower shield', type: 'shield', rarity: 'rare', def: 3, atk: -1 },
  'dragon-shield': { name: 'Dragon shield', type: 'shield', rarity: 'epic', def: 2, hp: 8 },
  'wizard-hat': { name: 'Wizard hat', type: 'head', rarity: 'uncommon', xp: 0.25 },
  'leaf-crown': { name: 'Crown of leaves', type: 'head', rarity: 'rare', regen: 2 },
  'berserker-helm': { name: 'Berserker helm', type: 'head', rarity: 'rare', atk: 3, def: -2 },
  'knight-helm': { name: "Knight's helm", type: 'head', rarity: 'epic', def: 2, hp: 4 },
  'chain-armor': { name: 'Chainmail', type: 'chest', rarity: 'uncommon', def: 2 },
  'thorn-armor': { name: 'Bramble vest', type: 'chest', rarity: 'rare', def: 1, thorns: 4 },
  'shadow-garb': { name: 'Shadow garb', type: 'chest', rarity: 'rare', crit: 0.1, speed: 1.15 },
  'royal-robe': { name: 'Royal robe', type: 'chest', rarity: 'rare', hp: 15 },
  'dragon-armor': { name: 'Dragon armor', type: 'chest', rarity: 'legendary', def: 4, hp: 8 },
  'thief-gloves': { name: "Thief's gloves", type: 'hands', rarity: 'uncommon', crit: 0.15 },
  'healer-gloves': { name: "Healer's gloves", type: 'hands', rarity: 'uncommon', heal: 0.1 },
  'giant-gauntlets': { name: "Giant's gauntlets", type: 'hands', rarity: 'rare', atk: 3, hp: -4 },
  'running-boots': { name: 'Running boots', type: 'feet', rarity: 'uncommon', speed: 1.25 },
  'moss-boots': { name: 'Mossy boots', type: 'feet', rarity: 'uncommon', hp: 2, regen: 1 },
  'knight-boots': { name: "Knight's boots", type: 'feet', rarity: 'epic', def: 2 },
  'thorn-ring': { name: 'Ring of thorns', type: 'accessory', rarity: 'rare', thorns: 3 },
  'troll-ring': { name: 'Troll ring', type: 'accessory', rarity: 'epic', regen: 3 },
  'glass-ring': { name: 'Glass ring', type: 'accessory', rarity: 'rare', atk: 4, hp: -8 },
  'scholar-amulet': { name: "Scholar's amulet", type: 'accessory', rarity: 'rare', xp: 0.25 },
  'vampire-fang': { name: 'Vampire fang', type: 'accessory', rarity: 'rare', leech: 1 },
  'lucky-coin': { name: 'Lucky coin', type: 'accessory', rarity: 'uncommon', crit: 0.1 },
  'heart-locket': { name: 'Heart locket', type: 'accessory', rarity: 'rare', hearts: 10 },
  'phoenix-feather': { name: 'Phoenix feather', type: 'accessory', rarity: 'legendary', revive: 1 },
  // For the usable slot. Every new character starts with the potion, so chests do not hold it. Rarity does not change what these do.
  'healing-potion': { name: 'Healing potion', type: 'usable', rarity: 'common', use: { heal: 0.3, wait: 30 * 60 }, chest: false },
  // For testing the knight and the front of the castle without the walk. Chests never hold it, and it does nothing in the arena.
  'courtyard-crystal': { name: 'Courtyard crystal', type: 'usable', rarity: 'legendary', use: { court: true, wait: 60 }, chest: false },
  // Nothing gives this any more. It stays for the characters who already have one.
  'master-sword': { name: 'Zelda master sword', type: 'weapon', rarity: 'legendary', atk: 4, slay: 1, chest: false },
  // For the end of the game, and for testing until then. Chests never hold them, and they do nothing in the arena.
  'life-crystal': { name: 'Crystal of life', type: 'accessory', rarity: 'legendary', endless: true, chest: false },
  'swift-feather': { name: 'Swift feather', type: 'accessory', rarity: 'legendary', speed: 2.5, phase: true, chest: false },
};
export const itemKind = (key: string): ItemKind | undefined => (Object.hasOwn(ITEMS, key) ? ITEMS[key] : undefined);

// The rarity of a new copy. Every copy of an item has the same one for now. To roll it instead, change this:
// everything else reads the rarity saved with the copy.
export const newRarity = (key: string): Rarity => itemKind(key)?.rarity ?? 'common';

// An item with the bonuses of one copy. Rarer copies have better ones, by at least 1. Penalties stay the same,
// and so do speed, unlimited health, the second life and one-hit kills, which are not amounts that can safely grow.
const GROWS = ['hp', 'atk', 'def', 'leech', 'thorns', 'crit', 'xp', 'heal', 'hearts', 'regen'] as const;
export function itemStats({ key, rarity }: Pick<Item, 'key' | 'rarity'>): ItemKind | undefined {
  const kind = itemKind(key), power = POWER[rarity];
  if (!kind || power === 100) return kind;
  const better = { ...kind };
  for (const k of GROWS) {
    const n = kind[k] ?? 0;
    if (n > 0) better[k] = Number.isInteger(n) ? Math.max(n + 1, Math.round((n * power) / 100)) : Math.round(n * power) / 100; // whole percents
  }
  return better;
}

// What one point of each bonus is worth, compared with one point of health. Health, attack and defense follow from what
// a level adds. The rest are first guesses. Shares are per 100%, and speed is for each time the normal speed on top.
const WORTH: Record<'hp' | 'atk' | 'def' | 'speed' | keyof Perks, number> = {
  hp: 1, atk: 6, def: 6, speed: 60, leech: 5, thorns: 2, crit: 60, xp: 50, heal: 100, hearts: 1, regen: 4, revive: 45, slay: 100,
};
const HEAL_WORTH = 25; // for a usable item that gives back full health once a minute
// How much all the bonuses of a copy are worth together, rarity included. Penalties count against it.
export function worthOf(item: Pick<Item, 'key' | 'rarity'>) {
  const kind = itemStats(item);
  if (!kind) return 0;
  const bonuses = { ...kind, speed: (kind.speed ?? 1) - 1 }, use = kind.use?.heal ? (kind.use.heal * HEAL_WORTH * 3600) / kind.use.wait : 0;
  return Math.max(0, Math.round((Object.keys(WORTH) as (keyof typeof WORTH)[]).reduce((n, k) => n + (bonuses[k] ?? 0) * WORTH[k], use)));
}
// Luck points, from 100 for no bonuses down towards 1: the better the bonuses, the lower the luck. An item with twice the
// luck of another is found twice as often in chests. A higher LUCK_CURVE makes strong items less rare.
const LUCK_CURVE = 5;
export const luckOf = (item: Pick<Item, 'key' | 'rarity'>) => Math.max(1, Math.round((100 * LUCK_CURVE) / (LUCK_CURVE + worthOf(item))));

// Picks an item for a chest, by luck. roll is a random number from 0 up to 1.
export function pickLoot(roll: number) {
  const all = Object.keys(ITEMS).filter(key => ITEMS[key].chest !== false).map(key => ({ key, luck: luckOf({ key, rarity: newRarity(key) }) }));
  let left = roll * all.reduce((n, i) => n + i.luck, 0);
  return (all.find(i => (left -= i.luck) < 0) ?? all[all.length - 1]).key;
}

// The same items with one of them moved to a slot, swapping out whatever is there, or to the backpack.
// Null if that is not allowed.
export function moveItem<T extends Item>(items: T[], id: string, to: Slot | null): T[] | null {
  const kind = itemKind(items.find(i => i.id === id)?.key ?? '');
  if (!kind || (to ? !slotsFor(kind.type).includes(to) : kind.type === 'weapon')) return null; // you always need a weapon
  return items.map(i => (i.id === id ? { ...i, slot: to } : to && i.slot === to ? { ...i, slot: null } : i));
}

export const gearOf = (items: Item[]): Gear => Object.fromEntries(items.flatMap(i => (i.slot ? [[i.slot, i.key]] : [])));
export const gearRarity = (items: Item[]): GearRarity => Object.fromEntries(items.flatMap(i => (i.slot ? [[i.slot, i.rarity]] : [])));
// The worn items again, from those two. Their ids are only the slot names.
export const wornItems = (gear: Gear, rarity: GearRarity): Item[] =>
  SLOTS.flatMap(slot => (gear[slot] ? [{ id: slot, key: gear[slot], rarity: rarity[slot] ?? 'common', slot }] : []));

// What a character brings into a fight. The server and the character page both use this, so they always agree.
export function loadoutOf(c: Pick<Character, 'level' | 'items'>): Required<Loadout> {
  const worn = c.items.filter(i => i.slot).flatMap(i => itemStats(i) ?? []);
  const sum = (stat: 'hp' | 'atk' | 'def') => worn.reduce((n, k) => n + (k[stat] ?? 0), 0);
  return { level: c.level, shield: worn.some(k => k.type === 'shield'), hp: sum('hp'), atk: sum('atk'), def: sum('def'),
    speed: Math.max(1, ...worn.map(k => k.speed ?? 1)), endless: worn.some(k => k.endless), phase: worn.some(k => k.phase), item: c.items.find(i => i.slot === 'usable')?.key ?? '' };
}

export function perksOf(items: Item[]): Perks {
  const all = { ...NO_PERKS };
  for (const i of items) {
    const kind = i.slot && itemStats(i);
    if (kind) for (const k of Object.keys(all) as (keyof Perks)[]) all[k] += kind[k] ?? 0;
  }
  return all;
}
