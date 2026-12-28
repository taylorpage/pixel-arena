# Items

How items, their rarity and their bonuses work. [PROJECT.md](./PROJECT.md) covers the rest of the game.

## Rarity

| Rarity | Color | Strength of bonuses |
| --- | --- | --- |
| Common | Grey `#b9b3bd` | 100% |
| Uncommon | Green `#52d653` | 110% |
| Rare | Blue `#4f9dff` | 120% |
| Epic | Purple `#c77dff` | 135% |
| Legendary | Orange `#ff9f2e` | 150% |

**Every copy of an item has the same rarity for now.** All Steel swords are epic. This will change in the future, so the game is built for it: see [Changing how rarity is chosen](#changing-how-rarity-is-chosen).

### What rarity does

- The bonuses in `ITEMS` (`src/shared/items.ts`) are for a common copy. `itemStats` multiplies them by the strength above (`POWER`).
- Whole numbers are rounded, but always grow by at least 1. So +4 attack becomes +5 on an epic copy, and +1 becomes +2 on any copy that is not common.
- Shares, such as the chance of double damage, are rounded to whole percents.
- These never change with rarity: penalties, speed, unlimited health and the second life.
- The bonuses count everywhere, including the arena. Effects still work in dungeons only.
- Rarity does not decide how often chests hold an item. `drop` does. The two agree today because the first rarities were picked from `drop`: leather, iron and starter gear is common, then 4 or 5 is uncommon, 3 is rare, 2 is epic and 1 is legendary. The two testing items are legendary.

The strengths and the rarity of each item are first guesses, not approved numbers.

### Where the colors show

- **Names in the corner of the game:** every worn item that is not common, seen by both players in the arena.
- **Weapon in hand:** a glow around it, seen by both players. Common weapons have none.
- **Backpack and slots:** the border, on the main page and in the dungeon's gear menu. A red background still means gear you can lose.
- **Item details:** the name is colored, and the rarity is written out.
- **Chest finds:** the name that rises out of the chest.

The colors are `RARITY_COLORS` in `src/client/art.ts`, the only place they are set.

## How items are saved

Each copy is one row in the `items` table:

| Column | What it holds |
| --- | --- |
| `id` | This copy |
| `character_id` | Who owns it |
| `item_key` | Which item it is, such as `steel-sword` |
| `rarity` | The rarity of this copy. The database accepts only the five names above |
| `equipped_slot` | Where it is worn, or empty when it is in the backpack |
| `created_at` | When it was made |

Bonuses are not saved. They are worked out from the key and the saved rarity, so the same row always gives the same item, and tuning a number changes every copy.

**The saved rarity always wins over the one in `items.ts`.** Changing an item's rarity there affects only new copies. To change copies that players already own, write a migration.

Migration `006_item_rarity.sql` added the column and gave existing items the rarity listed below.

### The path of a rarity

1. A chest opens and `Run` in `src/shared/run.ts` asks `newRarity` for the new copy's rarity. `npm run give` and starter gear do the same through `grantItem`.
2. The copy carries it during the dungeon, and `saveRun` saves it when the player takes the stairs.
3. `loadCharacter` loads it with the item.
4. Each snapshot sends the rarity of worn gear next to the gear, so the other player's browser can draw it.

The server decides all of this. The browser never sends a rarity.

## Changing how rarity is chosen

To roll a rarity for each copy, change `newRarity` in `items.ts`. Storage, bonuses and colors already use the copy's own rarity. Remember to:

- pass in a random number, because shared code must not call `Math.random`. For chests, use the server's secret loot numbers in `Run`, or players could predict them
- decide what `npm run give` and starter gear get
- check arena balance, because a legendary copy of an already strong item becomes possible
- consider that small bonuses hardly differ between rarities: +1 is +2 for all four higher ones

To add a rarity: add it to `RARITIES` and `POWER` in `items.ts` and to `RARITY_COLORS` in `art.ts`, and write a migration, because the database checks the names.

## Adding items and effects

- **An item:** add it to `ITEMS` with a `rarity`, and a `drop` if chests should hold it. Give it art in `ICONS` in `src/client/art.ts`; its colors there are also used on the character. The `metal` pattern there lists the key beginnings drawn as metal plates, such as `iron-`; all others look like leather. Add its row to the table below. No migration needed.
- **An effect:** add it to `NO_PERKS` in `items.ts`, and to `GROWS` if rarity should make it stronger. Describe it in `PERKS` and `SHORT` in `src/client/gear.ts`, and make it work in `run.ts`. Only the server uses effects, so they need no prediction. The exception is speed, which is part of the player.
- **An equipment slot:** add it to `SLOTS` in `items.ts`, name it in `gear.ts`, and write a migration, because the database checks slot names.

## Every item

Bonuses include the item's rarity. Chest odds are compared with each other: 10 is found ten times as often as 1. A test checks this table against the game and prints the row it expects.

| Item | Key | Rarity | Bonuses | Chest odds |
| --- | --- | --- | --- | --- |
| Training sword | `training-sword` | common | No bonus | never |
| Iron sword | `iron-sword` | common | +2 attack | 6 |
| Wooden shield | `wooden-shield` | common | No bonus | never |
| Iron shield | `iron-shield` | common | +1 defense | 6 |
| Leather cap | `leather-cap` | common | +2 health | 10 |
| Iron helm | `iron-helm` | common | +1 defense | 5 |
| Leather vest | `leather-armor` | common | +1 defense | 10 |
| Iron chestplate | `iron-armor` | common | +3 defense | 3 |
| Leather gloves | `leather-gloves` | common | +2 health | 10 |
| Iron gauntlets | `iron-gauntlets` | common | +1 attack | 5 |
| Leather boots | `leather-boots` | common | +2 health | 10 |
| Iron boots | `iron-boots` | common | +1 defense | 5 |
| Health charm | `health-charm` | uncommon | +7 health | 4 |
| Bone sword | `bone-sword` | uncommon | +4 attack, −1 defense | 4 |
| Spiked shield | `spiked-shield` | uncommon | +2 defense. In dungeons: 6 damage to beetles that hit you or your shield | 4 |
| Wizard hat | `wizard-hat` | uncommon | In dungeons: 28% more XP | 4 |
| Chainmail | `chain-armor` | uncommon | +3 defense | 5 |
| Thief's gloves | `thief-gloves` | uncommon | In dungeons: 17% chance of double damage | 4 |
| Healer's gloves | `healer-gloves` | uncommon | In dungeons: an extra 11% of your full health back for each beetle you beat | 4 |
| Running boots | `running-boots` | uncommon | In dungeons: 1.25 times the speed | 4 |
| Mossy boots | `moss-boots` | uncommon | +3 health. In dungeons: 2 health every 10 seconds | 4 |
| Lucky coin | `lucky-coin` | uncommon | In dungeons: 11% chance of double damage | 4 |
| Ring of power | `power-ring` | rare | +2 attack | 3 |
| Guard amulet | `guard-amulet` | rare | +2 defense | 3 |
| Golden sword | `golden-sword` | rare | +2 attack. In dungeons: 30% more XP | 3 |
| Assassin's blade | `assassin-blade` | rare | +2 attack. In dungeons: 30% chance of double damage | 3 |
| Tower shield | `tower-shield` | rare | −1 attack, +4 defense | 3 |
| Crown of leaves | `leaf-crown` | rare | In dungeons: 3 health every 10 seconds | 3 |
| Berserker helm | `berserker-helm` | rare | +4 attack, −2 defense | 3 |
| Bramble vest | `thorn-armor` | rare | +2 defense. In dungeons: 5 damage to beetles that hit you or your shield | 3 |
| Shadow garb | `shadow-garb` | rare | In dungeons: 1.15 times the speed, 12% chance of double damage | 3 |
| Royal robe | `royal-robe` | rare | +18 health | 3 |
| Giant's gauntlets | `giant-gauntlets` | rare | −4 health, +4 attack | 3 |
| Ring of thorns | `thorn-ring` | rare | In dungeons: 4 damage to beetles that hit you or your shield | 3 |
| Glass ring | `glass-ring` | rare | −8 health, +5 attack | 3 |
| Scholar's amulet | `scholar-amulet` | rare | In dungeons: 30% more XP | 3 |
| Vampire fang | `vampire-fang` | rare | In dungeons: 2 health back with each sword hit | 3 |
| Heart locket | `heart-locket` | rare | In dungeons: 12 extra health from each heart | 3 |
| Steel sword | `steel-sword` | epic | +5 attack | 2 |
| Vampire blade | `vampire-blade` | epic | +3 attack. In dungeons: 3 health back with each sword hit | 2 |
| Cursed greatsword | `cursed-greatsword` | epic | −10 health, +11 attack | 2 |
| Dragon shield | `dragon-shield` | epic | +11 health, +3 defense | 2 |
| Knight's helm | `knight-helm` | epic | +5 health, +3 defense | 2 |
| Knight's boots | `knight-boots` | epic | +3 defense | 2 |
| Troll ring | `troll-ring` | epic | In dungeons: 4 health every 10 seconds | 2 |
| Dragon armor | `dragon-armor` | legendary | +12 health, +6 defense | 1 |
| Phoenix feather | `phoenix-feather` | legendary | In dungeons: a second life, once per dungeon | 1 |
| Crystal of life | `life-crystal` | legendary | In dungeons: unlimited health | never |
| Swift feather | `swift-feather` | legendary | In dungeons: 2.5 times the speed | never |
