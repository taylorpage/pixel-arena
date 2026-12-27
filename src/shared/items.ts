// Every item in the game. The database stores only the key, so tuning an item here changes every copy of it.
import type { Loadout } from './rules.js';

export const SLOTS = ['weapon', 'shield', 'armor'] as const;
export type Slot = (typeof SLOTS)[number];
export type ItemKind = { name: string; slot: Slot; atk: number; def: number };
export type Item = { id: string; key: string; equipped: boolean };
export type Character = { id: string; name: string; level: number; xp: number; gold: number; items: Item[] };

// Starter gear adds nothing, so a new character fights exactly as before.
// The other numbers are first guesses. For scale, one level is worth 2 attack and 2 defense.
export const ITEMS: Record<string, ItemKind> = {
  'training-sword': { name: 'Training sword', slot: 'weapon', atk: 0, def: 0 },
  'iron-sword': { name: 'Iron sword', slot: 'weapon', atk: 2, def: 0 },
  'steel-sword': { name: 'Steel sword', slot: 'weapon', atk: 4, def: 0 },
  'wooden-shield': { name: 'Wooden shield', slot: 'shield', atk: 0, def: 0 },
  'iron-shield': { name: 'Iron shield', slot: 'shield', atk: 0, def: 1 },
  'leather-armor': { name: 'Leather armor', slot: 'armor', atk: 0, def: 1 },
  'iron-armor': { name: 'Iron armor', slot: 'armor', atk: 0, def: 3 },
};
export const itemKind = (key: string): ItemKind | undefined => (Object.hasOwn(ITEMS, key) ? ITEMS[key] : undefined);

// What a character brings into a fight. The server and the character page both use this, so they always agree.
export function loadoutOf(c: Pick<Character, 'level' | 'items'>): Required<Loadout> {
  const worn = c.items.filter(i => i.equipped).flatMap(i => itemKind(i.key) ?? []);
  return {
    level: c.level,
    shield: worn.some(k => k.slot === 'shield'),
    atk: worn.reduce((sum, k) => sum + k.atk, 0),
    def: worn.reduce((sum, k) => sum + k.def, 0),
  };
}
