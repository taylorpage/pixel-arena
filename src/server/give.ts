// Developer tool, until dungeons hand out loot: npm run give -- "Character name" iron-sword
import 'dotenv/config';
import { ITEMS } from '../shared/items.js';
import { levelFor } from '../shared/rules.js';
import { grantItem } from './characters.js';
import { closeDatabase, database, initializeDatabase } from './database.js';

const [name, what, amount] = process.argv.slice(2);
const isAmount = what === 'gold' || what === 'xp';
if (!name || !what || !(isAmount ? /^\d{1,7}$/.test(amount ?? '') : Object.hasOwn(ITEMS, what))) {
  console.error(`Usage:\n  npm run give -- "Character name" <item>\n  npm run give -- "Character name" gold|xp <amount>\nItems: ${Object.keys(ITEMS).join(', ')}`);
  process.exit(1);
}
try {
  await initializeDatabase();
  const { rows: [character] } = await database().query<{ id: string; name: string }>(
    'SELECT id, name FROM characters WHERE lower(name) = lower($1)', [name]);
  if (!character) throw new Error(`There is no character called "${name}".`);
  let level = '';
  if (isAmount) {
    const { rows: [now] } = await database().query<{ xp: number }>(
      `UPDATE characters SET ${what} = ${what} + $1 WHERE id = $2 RETURNING xp`, [Number(amount), character.id]);
    if (what === 'xp') level = ` They are now level ${levelFor(now.xp)}.`;
  } else await grantItem(database(), character.id, what);
  console.log(`Gave ${character.name} ${isAmount ? `${amount} ${what}` : ITEMS[what].name}.${level} Reload the page to see it.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
