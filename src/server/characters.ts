// Saved characters and what they own.
import type { Pool, PoolClient } from 'pg';
import { itemKind, type Character } from '../shared/items.js';
import { database, transaction } from './database.js';

export class ItemError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function loadCharacter(accountId: string, db: Pool | PoolClient = database()): Promise<Character | null> {
  const result = await db.query<Character>(`
    SELECT c.id, c.name, c.level, c.xp, c.gold, COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'key', i.item_key, 'equipped', i.equipped_slot IS NOT NULL)
                      ORDER BY i.created_at, i.id)
      FROM items i WHERE i.character_id = c.id
    ), '[]') AS items
    FROM characters c WHERE c.account_id = $1
  `, [accountId]);
  return result.rows[0] ?? null;
}

// The only way to create an item. Loot will use this too.
export async function grantItem(db: Pool | PoolClient, characterId: string, key: string, equip = false) {
  const kind = itemKind(key);
  if (!kind) throw new Error(`There is no item called "${key}".`);
  await db.query('INSERT INTO items (character_id, item_key, equipped_slot) VALUES ($1, $2, $3)',
    [characterId, key, equip ? kind.slot : null]);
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
export function setEquipped(accountId: string, itemId: string, equip: boolean) {
  return transaction(async db => {
    // Locking the character makes simultaneous changes take turns.
    const { rows: [owner] } = await db.query<{ id: string }>(
      'SELECT id FROM characters WHERE account_id = $1 FOR UPDATE', [accountId]);
    const { rows: [item] } = await db.query<{ item_key: string }>(
      'SELECT item_key FROM items WHERE id = $1 AND character_id = $2', [itemId, owner?.id]);
    const slot = item && itemKind(item.item_key)?.slot;
    if (!slot) throw new ItemError(404, 'You do not have that item.');
    if (!equip && slot === 'weapon') throw new ItemError(400, 'You always need a weapon. Equip another one to swap it.');
    if (equip) await db.query('UPDATE items SET equipped_slot = NULL WHERE character_id = $1 AND equipped_slot = $2', [owner.id, slot]);
    await db.query('UPDATE items SET equipped_slot = $1 WHERE id = $2', [equip ? slot : null, itemId]);
    return await loadCharacter(accountId, db) as Character;
  });
}
