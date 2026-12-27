// Saved characters and what they own.
import type { Pool, PoolClient } from 'pg';
import { itemKind, slotsFor, type Character, type Slot } from '../shared/items.js';
import { levelFor } from '../shared/rules.js';
import { database, transaction } from './database.js';

export class ItemError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function loadCharacter(accountId: string, db: Pool | PoolClient = database()): Promise<Character | null> {
  const result = await db.query<Omit<Character, 'level'>>(`
    SELECT c.id, c.name, c.xp, c.gold, COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'key', i.item_key, 'slot', i.equipped_slot)
                      ORDER BY i.created_at, i.id)
      FROM items i WHERE i.character_id = c.id
    ), '[]') AS items
    FROM characters c WHERE c.account_id = $1
  `, [accountId]);
  const row = result.rows[0];
  return row ? { ...row, level: levelFor(row.xp) } : null;
}

// The only way to create an item. Loot will use this too.
export async function grantItem(db: Pool | PoolClient, characterId: string, key: string, equip = false) {
  const kind = itemKind(key);
  if (!kind) throw new Error(`There is no item called "${key}".`);
  await db.query('INSERT INTO items (character_id, item_key, equipped_slot) VALUES ($1, $2, $3)',
    [characterId, key, equip ? slotsFor(kind.type)[0] : null]);
}

export function createCharacter(accountId: string, name: string, shield: boolean) {
  return transaction(async db => {
    const { rows: [row] } = await db.query<{ id: string }>(
      'INSERT INTO characters (account_id, name) VALUES ($1, $2) RETURNING id', [accountId, name]);
    await grantItem(db, row.id, 'training-sword', true);
    if (shield) await grantItem(db, row.id, 'wooden-shield', true);
    return await loadCharacter(accountId, db) as Character;
  });
}

// Puts an item on, swapping out whatever was in its slot, or takes it off.
// Accessories fit two slots. Without a wanted slot they go in a free one.
export function setEquipped(accountId: string, itemId: string, equip: boolean, wanted?: unknown) {
  return transaction(async db => {
    // Locking the character makes simultaneous changes take turns.
    const { rows: [owner] } = await db.query<{ id: string }>(
      'SELECT id FROM characters WHERE account_id = $1 FOR UPDATE', [accountId]);
    const { rows: [item] } = await db.query<{ item_key: string; equipped_slot: Slot | null }>(
      'SELECT item_key, equipped_slot FROM items WHERE id = $1 AND character_id = $2', [itemId, owner?.id]);
    const kind = item && itemKind(item.item_key);
    if (!kind) throw new ItemError(404, 'You do not have that item.');
    if (!equip && kind.type === 'weapon') throw new ItemError(400, 'You always need a weapon. Equip another one to swap it.');
    let slot: Slot | null = null;
    if (equip) {
      const fits = slotsFor(kind.type);
      if (wanted !== undefined && !fits.includes(wanted as Slot)) throw new ItemError(400, 'That item does not go there.');
      const { rows: worn } = await db.query<{ equipped_slot: Slot }>(
        'SELECT equipped_slot FROM items WHERE character_id = $1 AND equipped_slot = ANY($2::text[])', [owner.id, fits]);
      slot = wanted as Slot | undefined ?? item.equipped_slot ?? fits.find(s => !worn.some(w => w.equipped_slot === s)) ?? fits[0];
      await db.query('UPDATE items SET equipped_slot = NULL WHERE character_id = $1 AND equipped_slot = $2', [owner.id, slot]);
    }
    await db.query('UPDATE items SET equipped_slot = $1 WHERE id = $2', [slot, itemId]);
    return await loadCharacter(accountId, db) as Character;
  });
}
