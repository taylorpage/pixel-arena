// Saved characters and what they own.
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { itemKind, newRarity, slotsFor, type Character, type Rarity, type RunItem, type Slot } from '../shared/items.js';
import { levelFor } from '../shared/rules.js';
import { database, transaction } from './database.js';

export class ItemError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function loadCharacter(accountId: string, db: Pool | PoolClient = database()): Promise<Character | null> {
  const result = await db.query<Omit<Character, 'level'>>(`
    SELECT c.id, c.name, c.xp, c.gold, COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'key', i.item_key, 'rarity', i.rarity, 'slot', i.equipped_slot)
                      ORDER BY i.created_at, i.id)
      FROM items i WHERE i.character_id = c.id
    ), '[]') AS items, f.wins, f.losses, f.draws
    FROM characters c CROSS JOIN LATERAL (
      SELECT count(*) FILTER (WHERE won)::int AS wins,
             count(*) FILTER (WHERE NOT won)::int AS losses,
             count(*) FILTER (WHERE won IS NULL)::int AS draws
      FROM (
        SELECT CASE result WHEN 'red' THEN true WHEN 'blue' THEN false END AS won FROM fights WHERE red_id = c.id
        UNION ALL
        SELECT CASE result WHEN 'blue' THEN true WHEN 'red' THEN false END FROM fights WHERE blue_id = c.id
      ) results
    ) f
    WHERE c.account_id = $1
  `, [accountId]);
  const row = result.rows[0];
  return row ? { ...row, level: levelFor(row.xp) } : null;
}

// winner: 0 for red, 1 for blue, -1 for a draw.
export async function saveFight(redId: string, blueId: string, winner: number) {
  await database().query('INSERT INTO fights (red_id, blue_id, result) VALUES ($1, $2, $3)',
    [redId, blueId, winner < 0 ? 'draw' : winner ? 'blue' : 'red']);
}

// Adds to what is saved, so it is safe alongside other changes to the same character.
export async function addXp(characterId: string, amount: number) {
  await database().query('UPDATE characters SET xp = xp + $1 WHERE id = $2', [amount, characterId]);
}

// The only way to create an item.
export async function grantItem(db: Pool | PoolClient, characterId: string, key: string, equip = false, id: string = randomUUID(), rarity: Rarity = newRarity(key)) {
  const kind = itemKind(key);
  if (!kind) throw new Error(`There is no item called "${key}".`);
  await db.query('INSERT INTO items (id, character_id, item_key, rarity, equipped_slot) VALUES ($1, $2, $3, $4, $5)',
    [id, characterId, key, rarity, equip ? slotsFor(kind.type)[0] : null]);
}

// What a player carries out of a dungeon: the gear and gold they found and, if they changed it, what they wear.
// All of it, or none if something fails.
export const saveRun = (characterId: string, items: RunItem[], moved: boolean, gold = 0) => transaction(async db => {
  await db.query('SELECT id FROM characters WHERE id = $1 FOR UPDATE', [characterId]); // take turns with setEquipped
  for (const i of items) if (i.found) await grantItem(db, characterId, i.key, false, i.id, i.rarity);
  if (gold) await db.query('UPDATE characters SET gold = gold + $1 WHERE id = $2', [gold, characterId]);
  if (!moved) return;
  await db.query('UPDATE items SET equipped_slot = NULL WHERE character_id = $1', [characterId]);
  for (const i of items) {
    if (!i.slot) continue;
    const { rowCount } = await db.query('UPDATE items SET equipped_slot = $1 WHERE id = $2 AND character_id = $3', [i.slot, i.id, characterId]);
    if (!rowCount) throw new Error(`Item ${i.id} is worn but not saved.`);
  }
});

export function createCharacter(accountId: string, name: string, shield: boolean) {
  return transaction(async db => {
    const { rows: [row] } = await db.query<{ id: string }>(
      'INSERT INTO characters (account_id, name) VALUES ($1, $2) RETURNING id', [accountId, name]);
    await grantItem(db, row.id, 'training-sword', true);
    await grantItem(db, row.id, 'healing-potion', true);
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
