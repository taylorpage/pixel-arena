// Every item in the game. The database stores only the key, so tuning an item here changes every copy of it.
import type { Loadout } from './rules.js';

// Places on the body. Adding one also needs a migration, because the database checks these names.
export const SLOTS = ['head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2'] as const;
export type Slot = (typeof SLOTS)[number];
export type ItemType = 'head' | 'chest' | 'hands' | 'feet' | 'weapon' | 'shield' | 'accessory';
export type ItemKind = { name: string; type: ItemType; hp?: number; atk?: number; def?: number; speed?: number; endless?: boolean; drop?: number };
export type Item = { id: string; key: string; slot: Slot | null }; // slot: where it is worn, null in the backpack
export type RunItem = Item & { found?: boolean }; // found: picked up in the current dungeon, so not saved yet
export type Gear = Partial<Record<Slot, string>>; // the item key worn in each slot
export type Character = {
  id: string; name: string; level: number; xp: number; gold: number; items: Item[];
  wins: number; losses: number; draws: number;
};

export const slotsFor = (type: ItemType): Slot[] => (type === 'accessory' ? ['accessory1', 'accessory2'] : [type]);

// Starter gear adds nothing, so a new character fights exactly as before.
// drop: how often dungeon chests hold it, compared with the others. Without one, they never do.
// The other numbers are first guesses. For scale, one level is worth 12 health, 2 attack and 2 defense.
export const ITEMS: Record<string, ItemKind> = {
  'training-sword': { name: 'Training sword', type: 'weapon' },
  'iron-sword': { name: 'Iron sword', type: 'weapon', atk: 2, drop: 6 },
  'steel-sword': { name: 'Steel sword', type: 'weapon', atk: 4, drop: 2 },
  'wooden-shield': { name: 'Wooden shield', type: 'shield' },
  'iron-shield': { name: 'Iron shield', type: 'shield', def: 1, drop: 6 },
  'leather-cap': { name: 'Leather cap', type: 'head', hp: 2, drop: 10 },
  'iron-helm': { name: 'Iron helm', type: 'head', def: 1, drop: 5 },
  'leather-armor': { name: 'Leather vest', type: 'chest', def: 1, drop: 10 },
  'iron-armor': { name: 'Iron chestplate', type: 'chest', def: 3, drop: 3 },
  'leather-gloves': { name: 'Leather gloves', type: 'hands', hp: 2, drop: 10 },
  'iron-gauntlets': { name: 'Iron gauntlets', type: 'hands', atk: 1, drop: 5 },
  'leather-boots': { name: 'Leather boots', type: 'feet', hp: 2, drop: 10 },
  'iron-boots': { name: 'Iron boots', type: 'feet', def: 1, drop: 5 },
  'power-ring': { name: 'Ring of power', type: 'accessory', atk: 1, drop: 3 },
  'guard-amulet': { name: 'Guard amulet', type: 'accessory', def: 1, drop: 3 },
  'health-charm': { name: 'Health charm', type: 'accessory', hp: 6, drop: 4 },
  // For the end of the game, and for testing until then. Chests never hold them, and they do nothing in the arena.
  'life-crystal': { name: 'Crystal of life', type: 'accessory', endless: true },
  'swift-feather': { name: 'Swift feather', type: 'accessory', speed: 2.5 },
};
export const itemKind = (key: string): ItemKind | undefined => (Object.hasOwn(ITEMS, key) ? ITEMS[key] : undefined);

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

// What a character brings into a fight. The server and the character page both use this, so they always agree.
export function loadoutOf(c: Pick<Character, 'level' | 'items'>): Required<Loadout> {
  const worn = c.items.filter(i => i.slot).flatMap(i => itemKind(i.key) ?? []);
  const sum = (stat: 'hp' | 'atk' | 'def') => worn.reduce((n, k) => n + (k[stat] ?? 0), 0);
  return { level: c.level, shield: worn.some(k => k.type === 'shield'), hp: sum('hp'), atk: sum('atk'), def: sum('def'),
    speed: Math.max(1, ...worn.map(k => k.speed ?? 1)), endless: worn.some(k => k.endless) };
}
