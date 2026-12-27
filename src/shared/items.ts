// Every item in the game. The database stores only the key, so tuning an item here changes every copy of it.
import type { Loadout } from './rules.js';

// Places on the body. Adding one also needs a migration, because the database checks these names.
export const SLOTS = ['head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2'] as const;
export type Slot = (typeof SLOTS)[number];
export type ItemType = 'head' | 'chest' | 'hands' | 'feet' | 'weapon' | 'shield' | 'accessory';
export type ItemKind = { name: string; type: ItemType; hp?: number; atk?: number; def?: number };
export type Item = { id: string; key: string; slot: Slot | null }; // slot: where it is worn, null in the backpack
export type Gear = Partial<Record<Slot, string>>; // the item key worn in each slot
export type Character = {
  id: string; name: string; level: number; xp: number; gold: number; items: Item[];
  wins: number; losses: number; draws: number;
};

export const slotsFor = (type: ItemType): Slot[] => (type === 'accessory' ? ['accessory1', 'accessory2'] : [type]);

// Starter gear adds nothing, so a new character fights exactly as before.
// The other numbers are first guesses. For scale, one level is worth 12 health, 2 attack and 2 defense.
export const ITEMS: Record<string, ItemKind> = {
  'training-sword': { name: 'Training sword', type: 'weapon' },
  'iron-sword': { name: 'Iron sword', type: 'weapon', atk: 2 },
  'steel-sword': { name: 'Steel sword', type: 'weapon', atk: 4 },
  'wooden-shield': { name: 'Wooden shield', type: 'shield' },
  'iron-shield': { name: 'Iron shield', type: 'shield', def: 1 },
  'leather-cap': { name: 'Leather cap', type: 'head', hp: 2 },
  'iron-helm': { name: 'Iron helm', type: 'head', def: 1 },
  'leather-armor': { name: 'Leather vest', type: 'chest', def: 1 },
  'iron-armor': { name: 'Iron chestplate', type: 'chest', def: 3 },
  'leather-gloves': { name: 'Leather gloves', type: 'hands', hp: 2 },
  'iron-gauntlets': { name: 'Iron gauntlets', type: 'hands', atk: 1 },
  'leather-boots': { name: 'Leather boots', type: 'feet', hp: 2 },
  'iron-boots': { name: 'Iron boots', type: 'feet', def: 1 },
  'power-ring': { name: 'Ring of power', type: 'accessory', atk: 1 },
  'guard-amulet': { name: 'Guard amulet', type: 'accessory', def: 1 },
  'health-charm': { name: 'Health charm', type: 'accessory', hp: 6 },
};
export const itemKind = (key: string): ItemKind | undefined => (Object.hasOwn(ITEMS, key) ? ITEMS[key] : undefined);

export const gearOf = (items: Item[]): Gear => Object.fromEntries(items.flatMap(i => (i.slot ? [[i.slot, i.key]] : [])));

// What a character brings into a fight. The server and the character page both use this, so they always agree.
export function loadoutOf(c: Pick<Character, 'level' | 'items'>): Required<Loadout> {
  const worn = c.items.filter(i => i.slot).flatMap(i => itemKind(i.key) ?? []);
  const sum = (stat: 'hp' | 'atk' | 'def') => worn.reduce((n, k) => n + (k[stat] ?? 0), 0);
  return { level: c.level, shield: worn.some(k => k.type === 'shield'), hp: sum('hp'), atk: sum('atk'), def: sum('def') };
}
