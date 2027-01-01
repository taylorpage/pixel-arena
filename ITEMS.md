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
- These bonuses are added to the health, attack and defense that come from the level. [PROJECT.md](./PROJECT.md#next-session) explains how, and covers the stats feature that comes next.
- These never change with rarity: penalties, speed, walking through things, unlimited health, the second life and one-hit kills.
- The bonuses count everywhere, including the arena. Effects still work in dungeons only.
- Rarity makes bonuses better, and better bonuses mean less luck, so rarer copies are harder to find. See [Luck](#luck).

The strengths and the rarity of each item are first guesses, not approved numbers.

### Where the colors show

- **Names in the corner of the game:** every worn item that is not common, seen by both players in the arena.
- **Weapon in hand:** a glow around it, seen by both players. Common weapons have none.
- **Backpack and slots:** the border, on the main page and in the dungeon's gear menu. A red background still means gear you can lose.
- **Item details:** the name is colored, and the rarity is written out.
- **Chest finds:** the name that rises out of the chest.

The colors are `RARITY_COLORS` in `src/client/art.ts`, the only place they are set.

## Luck

Every item has luck points, from 1 to 100. **The better its bonuses, the lower its luck, and the harder it is to find in chests.** An item with luck 40 is found twice as often as one with luck 20.

Nobody types in the luck. `luckOf` in `items.ts` works it out from the copy's bonuses, rarity included, so new and changed items get the right luck by themselves:

1. `worthOf` adds up what the bonuses are worth, with 1 health as 1 point. Penalties are taken off.
2. Luck is 500 / (5 + worth), rounded. No bonuses gives 100. The 5 is `LUCK_CURVE`: a higher number makes strong items less rare.

| Bonus | Worth |
| --- | --- |
| 1 health | 1 |
| 1 attack or 1 defense | 6 |
| 1 health back with each hit | 5 |
| 1 thorns damage | 2 |
| 10% chance of double damage | 6 |
| 10% more XP | 5 |
| 10% more health back for each beetle | 10 |
| 1 extra health from each heart | 1 |
| 1 health every 10 seconds | 4 |
| 10% more speed | 6 |
| A usable item that gives back full health once a minute | 25 |
| A second life | 45 |
| One-hit kills | 100 |

Example: a Steel sword gives +5 attack, worth 30, so its luck is 500 / 35 = 14.

- Health, attack and defense follow from what a level adds: 12 health, 2 attack or 2 defense. The other numbers (`WORTH`) and the curve are first guesses.
- Item details show the luck, on the main page and in the dungeon's gear menu.
- The three starter items (training sword, wooden shield and healing potion), the three testing items and the Zelda master sword have `chest: false`, so chests never hold them. The sword came from a boss who was removed, so nothing gives it now.
- Luck is not saved in the database, because it follows from the item.
- **This is not the luck stat of a character** (`stat_luck`), which has no effect yet.

## Usable items

One slot, `usable`, holds an item that does something when you press a button. It is swapped like other gear, and it works in dungeons and in the arena.

- Q or the middle mouse button uses it, or a click on its picture at the top of the game.
- It is not used up. It recharges, and the wait goes on when you swap items, so carrying two is no way around it. It is ready again at the start of each fight and each dungeon.
- At full health a potion is not spent. You cannot use an item while staggered.
- The server decides what it does. The browser does not predict it.

Every new character starts with a healing potion in this slot, so it never has to be found. Its numbers are first guesses.

The **courtyard crystal** is for testing. It takes you from anywhere in the forest to the courtyard, just out of the knight's sight (`GATE.arrive` in `run.ts`). It does nothing inside the castle or in the arena. Hand it out with `npm run give`.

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

- **An item:** add it to `ITEMS` with a `rarity`. Its luck, which decides how often chests hold it, follows from its bonuses. Add `chest: false` if they never should. Give it art in `ICONS` in `src/client/art.ts`; its colors there are also used on the character. The `metal` pattern there lists the key beginnings drawn as metal plates, such as `iron-`; all others look like leather. Add its row to the table below. No migration needed.
- **An effect:** add it to `NO_PERKS` in `items.ts`, say what it is worth in `WORTH` so that it counts for [luck](#luck), and to `GROWS` if rarity should make it stronger. Describe it in `PERKS` and `SHORT` in `src/client/gear.ts`, and make it work in `run.ts`. Only the server uses effects, so they need no prediction. The exception is speed, which is part of the player.
- **A usable item:** an item with `type: 'usable'` and `use`, which says what it does. `useItem` in `src/shared/use.ts` carries it out, in the arena and in dungeons. For one that does something other than heal, add to `Use` in `items.ts`, to `useItem`, and to `bonus` in `gear.ts`, and say what it is worth in `worthOf`. Rarity does not change what usable items do. See [Usable items](#usable-items).
- **An equipment slot:** add it to `SLOTS` in `items.ts`, name it in `gear.ts`, and write a migration, because the database checks slot names.

## Every item

Bonuses include the item's rarity. Luck says how easily chests give the item: see [Luck](#luck). A test checks this table against the game and prints the row it expects.

| Item | Key | Rarity | Bonuses | Luck |
| --- | --- | --- | --- | --- |
| Training sword | `training-sword` | common | No bonus | never |
| Iron sword | `iron-sword` | common | +2 attack | 29 |
| Wooden shield | `wooden-shield` | common | No bonus | never |
| Iron shield | `iron-shield` | common | +1 defense | 45 |
| Leather cap | `leather-cap` | common | +2 health | 71 |
| Iron helm | `iron-helm` | common | +1 defense | 45 |
| Leather vest | `leather-armor` | common | +1 defense | 45 |
| Iron chestplate | `iron-armor` | common | +3 defense | 22 |
| Leather gloves | `leather-gloves` | common | +2 health | 71 |
| Iron gauntlets | `iron-gauntlets` | common | +1 attack | 45 |
| Leather boots | `leather-boots` | common | +2 health | 71 |
| Iron boots | `iron-boots` | common | +1 defense | 45 |
| Health charm | `health-charm` | uncommon | +7 health | 42 |
| Bone sword | `bone-sword` | uncommon | +4 attack, −1 defense | 22 |
| Spiked shield | `spiked-shield` | uncommon | +2 defense. In dungeons: 6 damage to monsters that hit you or your shield | 17 |
| Wizard hat | `wizard-hat` | uncommon | In dungeons: 28% more XP | 26 |
| Chainmail | `chain-armor` | uncommon | +3 defense | 22 |
| Thief's gloves | `thief-gloves` | uncommon | In dungeons: 17% chance of double damage | 33 |
| Healer's gloves | `healer-gloves` | uncommon | In dungeons: an extra 11% of your full health back for each beetle you beat, less for smaller monsters | 31 |
| Running boots | `running-boots` | uncommon | In dungeons: 1.25 times the speed | 25 |
| Mossy boots | `moss-boots` | uncommon | +3 health. In dungeons: 2 health every 10 seconds | 31 |
| Lucky coin | `lucky-coin` | uncommon | In dungeons: 11% chance of double damage | 42 |
| Healing potion | `healing-potion` | common | When used: gives back 30% of your full health, then recharges for 30 seconds | never |
| Courtyard crystal | `courtyard-crystal` | legendary | When used: takes you from the forest to the castle's courtyard, then recharges for 1 second | never |
| Ring of power | `power-ring` | rare | +2 attack | 29 |
| Guard amulet | `guard-amulet` | rare | +2 defense | 29 |
| Golden sword | `golden-sword` | rare | +2 attack. In dungeons: 30% more XP | 16 |
| Assassin's blade | `assassin-blade` | rare | +2 attack. In dungeons: 30% chance of double damage | 14 |
| Tower shield | `tower-shield` | rare | −1 attack, +4 defense | 22 |
| Crown of leaves | `leaf-crown` | rare | In dungeons: 3 health every 10 seconds | 29 |
| Berserker helm | `berserker-helm` | rare | +4 attack, −2 defense | 29 |
| Bramble vest | `thorn-armor` | rare | +2 defense. In dungeons: 5 damage to monsters that hit you or your shield | 19 |
| Shadow garb | `shadow-garb` | rare | In dungeons: 1.15 times the speed, 12% chance of double damage | 24 |
| Royal robe | `royal-robe` | rare | +18 health | 22 |
| Giant's gauntlets | `giant-gauntlets` | rare | −4 health, +4 attack | 20 |
| Ring of thorns | `thorn-ring` | rare | In dungeons: 4 damage to monsters that hit you or your shield | 38 |
| Glass ring | `glass-ring` | rare | −8 health, +5 attack | 19 |
| Scholar's amulet | `scholar-amulet` | rare | In dungeons: 30% more XP | 25 |
| Vampire fang | `vampire-fang` | rare | In dungeons: 2 health back with each sword hit | 33 |
| Heart locket | `heart-locket` | rare | In dungeons: 12 extra health from each heart | 29 |
| Steel sword | `steel-sword` | epic | +5 attack | 14 |
| Vampire blade | `vampire-blade` | epic | +3 attack. In dungeons: 3 health back with each sword hit | 13 |
| Cursed greatsword | `cursed-greatsword` | epic | −10 health, +11 attack | 8 |
| Dragon shield | `dragon-shield` | epic | +11 health, +3 defense | 15 |
| Knight's helm | `knight-helm` | epic | +5 health, +3 defense | 18 |
| Knight's boots | `knight-boots` | epic | +3 defense | 22 |
| Troll ring | `troll-ring` | epic | In dungeons: 4 health every 10 seconds | 24 |
| Dragon armor | `dragon-armor` | legendary | +12 health, +6 defense | 9 |
| Phoenix feather | `phoenix-feather` | legendary | In dungeons: a second life, once per dungeon | 10 |
| Zelda master sword | `master-sword` | legendary | +6 attack. In dungeons: every monster falls to one hit | never |
| Crystal of life | `life-crystal` | legendary | In dungeons: unlimited health | never |
| Swift feather | `swift-feather` | legendary | In dungeons: 2.5 times the speed, you walk through trees, plants, walls and everything else | never |
