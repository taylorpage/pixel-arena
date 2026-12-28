// Every item in the game. The database stores the key and the rarity of each copy, so tuning an item here changes
// every copy of it, except its rarity. ITEMS.md explains all of this.
import type { Loadout } from './rules.js';

// Places on the body. Adding one also needs a migration, because the database checks these names.
export const SLOTS = ['head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2'] as const;
export type Slot = (typeof SLOTS)[number];
export type ItemType = 'head' | 'chest' | 'hands' | 'feet' | 'weapon' | 'shield' | 'accessory';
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
};
export type Perks = typeof NO_PERKS;
// From worst to best. Adding one also needs a migration, because the database checks these names.
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
// How strong bonuses are, in percent of the numbers in ITEMS. First guesses.
export const POWER: Record<Rarity, number> = { common: 100, uncommon: 110, rare: 120, epic: 135, legendary: 150 };
export type ItemKind = { name: string; type: ItemType; rarity: Rarity; hp?: number; atk?: number; def?: number; speed?: number; endless?: boolean; drop?: number } & Partial<Perks>;
export type Item = { id: string; key: string; rarity: Rarity; slot: Slot | null }; // slot: where it is worn, null in the backpack
export type RunItem = Item & { found?: boolean }; // found: picked up in the current dungeon, so not saved yet
export type Gear = Partial<Record<Slot, string>>; // the item key worn in each slot
export type GearRarity = Partial<Record<Slot, Rarity>>; // and the rarity of that copy
export type Character = {
  id: string; name: string; level: number; xp: number; gold: number; items: Item[];
  wins: number; losses: number; draws: number;
};

export const slotsFor = (type: ItemType): Slot[] => (type === 'accessory' ? ['accessory1', 'accessory2'] : [type]);

// Starter gear adds nothing, so a new character fights exactly as before.
// rarity: what a new copy gets. The bonuses here are for a common copy, and rarer ones get more: see itemStats.
// drop: how often dungeon chests hold it, compared with the others. Without one, they never do.
// The other numbers are first guesses. For scale, one level is worth 12 health, 2 attack and 2 defense.
export const ITEMS: Record<string, ItemKind> = {
  'training-sword': { name: 'Training sword', type: 'weapon', rarity: 'common' },
  'iron-sword': { name: 'Iron sword', type: 'weapon', rarity: 'common', atk: 2, drop: 6 },
  'steel-sword': { name: 'Steel sword', type: 'weapon', rarity: 'epic', atk: 4, drop: 2 },
  'wooden-shield': { name: 'Wooden shield', type: 'shield', rarity: 'common' },
  'iron-shield': { name: 'Iron shield', type: 'shield', rarity: 'common', def: 1, drop: 6 },
  'leather-cap': { name: 'Leather cap', type: 'head', rarity: 'common', hp: 2, drop: 10 },
  'iron-helm': { name: 'Iron helm', type: 'head', rarity: 'common', def: 1, drop: 5 },
  'leather-armor': { name: 'Leather vest', type: 'chest', rarity: 'common', def: 1, drop: 10 },
  'iron-armor': { name: 'Iron chestplate', type: 'chest', rarity: 'common', def: 3, drop: 3 },
  'leather-gloves': { name: 'Leather gloves', type: 'hands', rarity: 'common', hp: 2, drop: 10 },
  'iron-gauntlets': { name: 'Iron gauntlets', type: 'hands', rarity: 'common', atk: 1, drop: 5 },
  'leather-boots': { name: 'Leather boots', type: 'feet', rarity: 'common', hp: 2, drop: 10 },
  'iron-boots': { name: 'Iron boots', type: 'feet', rarity: 'common', def: 1, drop: 5 },
  'power-ring': { name: 'Ring of power', type: 'accessory', rarity: 'rare', atk: 1, drop: 3 },
  'guard-amulet': { name: 'Guard amulet', type: 'accessory', rarity: 'rare', def: 1, drop: 3 },
  'health-charm': { name: 'Health charm', type: 'accessory', rarity: 'uncommon', hp: 6, drop: 4 },
  // Gear with a twist: an effect, or a price to pay.
  'bone-sword': { name: 'Bone sword', type: 'weapon', rarity: 'uncommon', atk: 3, def: -1, drop: 4 },
  'golden-sword': { name: 'Golden sword', type: 'weapon', rarity: 'rare', atk: 1, xp: 0.25, drop: 3 },
  'assassin-blade': { name: "Assassin's blade", type: 'weapon', rarity: 'rare', atk: 1, crit: 0.25, drop: 3 },
  'vampire-blade': { name: 'Vampire blade', type: 'weapon', rarity: 'epic', atk: 2, leech: 2, drop: 2 },
  'cursed-greatsword': { name: 'Cursed greatsword', type: 'weapon', rarity: 'epic', atk: 8, hp: -10, drop: 2 },
  'spiked-shield': { name: 'Spiked shield', type: 'shield', rarity: 'uncommon', def: 1, thorns: 5, drop: 4 },
  'tower-shield': { name: 'Tower shield', type: 'shield', rarity: 'rare', def: 3, atk: -1, drop: 3 },
  'dragon-shield': { name: 'Dragon shield', type: 'shield', rarity: 'epic', def: 2, hp: 8, drop: 2 },
  'wizard-hat': { name: 'Wizard hat', type: 'head', rarity: 'uncommon', xp: 0.25, drop: 4 },
  'leaf-crown': { name: 'Crown of leaves', type: 'head', rarity: 'rare', regen: 2, drop: 3 },
  'berserker-helm': { name: 'Berserker helm', type: 'head', rarity: 'rare', atk: 3, def: -2, drop: 3 },
  'knight-helm': { name: "Knight's helm", type: 'head', rarity: 'epic', def: 2, hp: 4, drop: 2 },
  'chain-armor': { name: 'Chainmail', type: 'chest', rarity: 'uncommon', def: 2, drop: 5 },
  'thorn-armor': { name: 'Bramble vest', type: 'chest', rarity: 'rare', def: 1, thorns: 4, drop: 3 },
  'shadow-garb': { name: 'Shadow garb', type: 'chest', rarity: 'rare', crit: 0.1, speed: 1.15, drop: 3 },
  'royal-robe': { name: 'Royal robe', type: 'chest', rarity: 'rare', hp: 15, drop: 3 },
  'dragon-armor': { name: 'Dragon armor', type: 'chest', rarity: 'legendary', def: 4, hp: 8, drop: 1 },
  'thief-gloves': { name: "Thief's gloves", type: 'hands', rarity: 'uncommon', crit: 0.15, drop: 4 },
  'healer-gloves': { name: "Healer's gloves", type: 'hands', rarity: 'uncommon', heal: 0.1, drop: 4 },
  'giant-gauntlets': { name: "Giant's gauntlets", type: 'hands', rarity: 'rare', atk: 3, hp: -4, drop: 3 },
  'running-boots': { name: 'Running boots', type: 'feet', rarity: 'uncommon', speed: 1.25, drop: 4 },
  'moss-boots': { name: 'Mossy boots', type: 'feet', rarity: 'uncommon', hp: 2, regen: 1, drop: 4 },
  'knight-boots': { name: "Knight's boots", type: 'feet', rarity: 'epic', def: 2, drop: 2 },
  'thorn-ring': { name: 'Ring of thorns', type: 'accessory', rarity: 'rare', thorns: 3, drop: 3 },
  'troll-ring': { name: 'Troll ring', type: 'accessory', rarity: 'epic', regen: 3, drop: 2 },
  'glass-ring': { name: 'Glass ring', type: 'accessory', rarity: 'rare', atk: 4, hp: -8, drop: 3 },
  'scholar-amulet': { name: "Scholar's amulet", type: 'accessory', rarity: 'rare', xp: 0.25, drop: 3 },
  'vampire-fang': { name: 'Vampire fang', type: 'accessory', rarity: 'rare', leech: 1, drop: 3 },
  'lucky-coin': { name: 'Lucky coin', type: 'accessory', rarity: 'uncommon', crit: 0.1, drop: 4 },
  'heart-locket': { name: 'Heart locket', type: 'accessory', rarity: 'rare', hearts: 10, drop: 3 },
  'phoenix-feather': { name: 'Phoenix feather', type: 'accessory', rarity: 'legendary', revive: 1, drop: 1 },
  // For the end of the game, and for testing until then. Chests never hold them, and they do nothing in the arena.
  'life-crystal': { name: 'Crystal of life', type: 'accessory', rarity: 'legendary', endless: true },
  'swift-feather': { name: 'Swift feather', type: 'accessory', rarity: 'legendary', speed: 2.5 },
};
export const itemKind = (key: string): ItemKind | undefined => (Object.hasOwn(ITEMS, key) ? ITEMS[key] : undefined);

// The rarity of a new copy. Every copy of an item has the same one for now. To roll it instead, change this:
// everything else reads the rarity saved with the copy.
export const newRarity = (key: string): Rarity => itemKind(key)?.rarity ?? 'common';

// An item with the bonuses of one copy. Rarer copies have better ones, by at least 1. Penalties stay the same,
// and so do speed, unlimited health and the second life, which are not amounts that can safely grow.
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

// Picks an item for a chest. roll is a random number from 0 up to 1.
export function pickLoot(roll: number) {
  const all = Object.entries(ITEMS).filter(([, k]) => k.drop);
  let left = roll * all.reduce((n, [, k]) => n + k.drop!, 0);
  return (all.find(([, k]) => (left -= k.drop!) < 0) ?? all[all.length - 1])[0];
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
    speed: Math.max(1, ...worn.map(k => k.speed ?? 1)), endless: worn.some(k => k.endless) };
}

export function perksOf(items: Item[]): Perks {
  const all = { ...NO_PERKS };
  for (const i of items) {
    const kind = i.slot && itemStats(i);
    if (kind) for (const k of Object.keys(all) as (keyof Perks)[]) all[k] += kind[k] ?? 0;
  }
  return all;
}
