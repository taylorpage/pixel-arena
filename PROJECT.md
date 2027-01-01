# Pixel Arena: project handoff

Read this first when starting a new session. It holds what the game is, what has been decided, what is built, and what comes next.

**Status (27 December 2026):** steps 1 to 3 are built, and the feel of the fighting is approved, both in the arena and against beetles. Saved items, equipment, levelling up and the main page, which belong to step 5, were built early. Dungeons have random rooms, monsters, which give XP, and a boss by the stairs who drops the Zelda master sword: Sid in the forest, Fenrir in the volcano. Chests hold gear, kept by taking the stairs, or hearts that raise health for that dungeon. Gear can be changed during a dungeon. Dungeons are a dense pine forest or a volcano, chosen on the main page, with plants to cut that sometimes leave a small heart or a gold coin. A mini map fills in as you explore.

**Current focus:** back to the stats. The pine forest and the plants to cut are played and approved. Forest monsters, the mini map, the volcano and Fenrir are built; ask what the developer thinks of them. Mana and the spin attack it pays for are built. Points at level-up are the suggested next step. See [Next session](#next-session). Items, rarity and item luck have their own page: [ITEMS.md](./ITEMS.md).

## The game

An online 2D pixel game in the browser, seen from above like a Game Boy Zelda game.

1. Create a character.
2. Run dungeons that are random every time. Beat monsters for XP, gold, weapons and armor.
3. Repeat as often as you like. Dungeons exist only to train your character.
4. Fight other players online in the arena, in real time. **The arena is the main goal.**

One developer, a professional software engineer. As much JavaScript as possible.

## Decisions

### Decided

| Topic | Decision |
| --- | --- |
| Arena combat | Real time, starting with 1v1 |
| What wins fights | Mostly training, not skill. The controls stay simple |
| Actions | Move, attack, block if a shield is equipped, and a spin attack that costs mana |
| Controls | Move with arrows or WASD. Attack with left click, J or Space. Block with right click, K or Shift. Spin attack with L or E, in dungeons only. The mouse does not aim: you face the way you last moved |
| Art style | Pixel art with two art pixels for each world pixel, so gear is easy to see on the character. The world, speeds and hitboxes did not change |
| Biomes | The full game will have several. The forest came first, then the volcano. The player picks one on the main page. The arena keeps its stone room |
| The volcano | Asked for by the developer, as lively as the forest. Same rooms and numbers. Claude chose the rest: pools of lava that burn 8% of full health about twice a second, but not monsters, and seven monsters that fight exactly like the forest's |
| Dungeon shape | No rigid square walls: corners are cut at 45 degrees, and walls bulge |
| Dungeon size | 10 to 14 rooms on a 5 x 5 grid. Paths are 10 tiles wide, because the developer found 3 too slim, and rooms are 15 to 20 by 13 to 16 |
| Healing in dungeons | Each beetle you beat gives back 25% of your full health |
| Chests | One at every dead end, never in the start or stairs room. Walking into one opens it |
| Chest contents | Gear, or a heart: +10 health and +10 maximum health until the dungeon ends |
| Things in the way | Lots, asked for by the developer, who wants it hard to walk through: trees, all of them pines, stumps and boulders in rooms and hallways, always with a way around |
| Bushes | Leafy plants all over the dungeon, not round bushes. They slow you to 45% of walking speed until one hit cuts them. Some leave a small heart or a single gold coin |
| Keeping loot | Gear and gold are yours when you take the stairs. Dying, leaving or starting a new dungeon loses them. That gold follows the same rule as gear was Claude's choice |
| Gear menu in dungeons | I or the Gear button opens it, and the dungeon pauses. Found gear can be worn at once. It is red, because it can still be lost. Dying, leaving or starting a new dungeon puts you back in what you wore before |
| Beetle XP | 4 times the beetle's level |
| Forest monsters | Most of the monsters. Beetles are few: one in each fourth room. About 35 forest monsters and two or three beetles in a dungeon: the developer asked for twice the monsters, did not want to keep meeting beetles, then doubled the forest monsters again, and then the number of kinds: eight with the beetle, not counting Sid. Health follows from the XP a monster gives: 10 for each XP at level 1, and 3 more with each level. They must not be too hard at level 1 |
| Equipment | Weapon, shield, helmet, chest piece, gloves, boots and two accessories |
| Item rarity | Common grey, uncommon green, rare blue, epic purple, legendary orange. Saved with each copy. Rarer means better bonuses. Fixed for each item for now; the developer expects that to change. See [ITEMS.md](./ITEMS.md) |
| Sid, the boss | A huge, fat man in a robe, with black hair and a beard, who farts. The robe, the weight and the farting were asked for by the developer. He is waiting by the stairs at the end of every dungeon. Beating him gives the Zelda master sword, which beats any monster with one hit |
| Fenrir, the volcano's boss | Asked for by the developer: a wolf that squats giant boulders of lava. Claude read "squats" as lifting, and chose the name, the throwing and the numbers. He has Sid's health, XP and drop |
| Item luck | Every item has luck points. The more its bonuses are worth, the lower its luck and the harder it is to find in chests. Worked out, never typed in. See [ITEMS.md](./ITEMS.md#luck) |
| Blocking | Slows you, locks the way you face, and stops front hits only |
| Blocked sword hit | Briefly staggers the attacker |
| Holding block too long | Breaks your guard. You cannot block again until it refills |
| Unblocked hits | Full damage from any side you are not blocking |
| Fighting yourself | Not allowed. A character can be in only one arena at a time |
| Accounts | Self-managed email and password for now; use a managed provider later if needed |
| Saved data | PostgreSQL |
| Dying in a dungeon | You lose that run's loot and keep your XP |
| Arena stakes | A wager of gold, items or both. Each player offers what they are willing to lose, and both must press Agree |
| Money | In-game gold only |
| Levelling up | Automatic. Each level needs 100 more XP than the last: 100 for level 2, 200 more for level 3, and so on. Level 10 is the highest and takes 4,500 XP in total |
| Stats | Health, attack and luck to start with, then mana, shown on the main page. Levelling up will give points to put into them, on top of the automatic growth, which stays as it is. Luck has no effect until its system is designed |
| Gold's later use | A market for items and stat upgrades |

### Suggested, not confirmed

Check these with the developer before building them.

- **Power brackets:** match players by level plus gear, because training decides most fights and new players would otherwise always lose.
- **Wager safety:** changing an offer clears both agreements. The server locks the stakes before the fight. Quitting counts as a loss. If the server fails, both offers go back.
- **Stat points (a best guess, asked for by the developer, who does not know the numbers yet):** 1 point for each level gained, so 9 at level 10. A point adds 6 health or 1 attack, which is half of what a level adds by itself, or 4 mana, which is as much as a level adds. All 9 in one stat gives a level 10 character 202 health instead of 148, or 32 attack instead of 23: over a third more. Luck's effect is not guessed yet. Characters that already have levels get the points for them. Points left are the level minus 1, minus the points spent, so they need no column.
- **Uneven wagers:** allow any deal both accept, with a clear warning when it is lopsided.
- **Buying stats with gold:** cap it by level, so big wager wins cannot replace training.
- **Real money:** do not let players buy gold or cash it out without legal advice, because wagers could then count as gambling.
- **Account recovery:** email verification and password reset are not in the first account-creation slice.

### Open questions

1. Should there later be exits between floors, with harder floors and better loot each time? For now you leave with your loot by the stairs, whether or not you beat every beetle.
2. Does the market sell players' items, only the game's, or both?
3. Must both wager offers be worth about the same?
4. Is there a limit on stats bought with gold? This may be settled by the stats feature, which comes next.
5. Are the item bonuses, the rarity of each item and the strength of each rarity right? They are guesses. A full iron set with the iron shield gives 6 defense and 1 attack, about three levels' worth of defense.

## Build order

- [x] **1. Combat room:** one hero, one sword and shield, one monster
- [x] **2. Online 1v1:** two players on a real server, with fake lag for testing
- [x] **3. Accounts and character creation:** sign up, sign in, save one character per account
- [ ] **4. Dungeons:** random rooms, monsters, treasure, a boss, an exit. Started: rooms, hallways, the horned beetle, XP, chests with gear and hearts, and Sid the boss by the stairs
- [ ] **5. Progression:** levels, gold, inventory, equipment. Inventory, equipment and levels are done, on the main page; beetles give XP; gold comes from cutting bushes, but nothing in the game spends it yet
- [ ] **6. Full arena:** wagers, power brackets, matchmaking, rankings
- [ ] **7. Market and polish:** spending gold, more art, sound, monsters, balancing

Left out of the first version: guilds, chat, team battles and large shared worlds.

## What works today

- **Accounts:** sign up, sign in and out, with a seven-day session. One character per account.
- **Main page:** opens after signing in. Shows the character wearing their gear, level, an XP bar, gold, wins and losses, health, attack and defense (with the share that comes from gear), eight equipment slots and the backpack.
- **Levels:** worked out from saved XP by `levelFor` in `src/shared/rules.ts`. The database has no level column. In a dungeon, a meter shows your level and XP live, and reaching a level is announced on screen. The extra strength still waits for the next dungeon.
- **Items:** 50 of them, in `src/shared/items.ts`. Chests can hold 45: all but the two starter pieces, the two testing items and the Zelda master sword. Selecting one shows how stats would change before equipping it. A weapon can be swapped but not removed. When both accessory slots are full, the player picks which to replace.
- **Item effects:** added on 27 December 2026 with 31 items meant for testing, until the developer brings their own ideas. Health back with each hit, thorns, double damage, extra XP, more healing from beetles, bigger hearts, slow healing, a second life and more speed. Effects work in dungeons only and add up, except speed, where the fastest piece counts. Some gear has a price, such as attack for less health. Those plus and minus stats count in the arena too.
- **Gear on screen:** the names of a fighter's special gear sit in a top corner of the game picture, with the total bonuses of everything worn below them. Common gear (starter, leather and iron) is not named; the rest is in the color of its rarity. In the arena both players have a list, without effects, because those do nothing there. The developer tried small icons first and did not want them. Rarity also colors slots, item details and chest finds, and makes weapons glow.
- **Testing items:** the Crystal of life (hits land but take no health) and the Swift feather (2.5 times the walking speed). Meant for the end of the game; for now they make testing dungeons easier, and the developer's character wears both. Chests never hold them. They do nothing in the arena, because nobody could beat a player with endless health. Hand them out with `npm run give`.
- **Arena:** gear bonuses count in fights, and fighters wear their armor, weapon, shield and accessories. The collar, belt, helmet crest and shield emblem keep the side's red or blue. Leaving mid-fight asks first, because it is a loss.
- **Dungeons:** opened from the main page and run by the server. They look like a forest with castle ruins and vines: clearings and paths between trees, with slopes instead of square corners, dense groves of pines, stumps and boulders to walk around, leafy plants that slow you until you cut them, drifting mist, cloud shadows and fireflies. 10 to 14 random rooms, a monster in every room except the first and about three times as many roaming anywhere, most of them one of seven kinds of forest monster and two or three horned beetles, and stairs that end the dungeon at any time. Beetles are the player's level and give 4 XP times that level, saved as each one dies, and 25% of your health back. Chests at the dead ends hold gear or a heart. Some cut plants leave a small heart or one gold coin, picked up by walking over it. The page asks before you leave while carrying gear or gold. The gear menu (I) pauses the dungeon and changes gear with the same slots, backpack and comparison as the main page. Health refills fully and new levels count from the next dungeon. A character cannot be in a dungeon and an arena at once.
- **The volcano:** the second kind of dungeon, with its own button on the main page. Islands in a moving sea of lava, pools that burn, small volcanoes that smoke, burnt trees, black glass, fire crystals, burnt castle ruins, plants to cut, embers, ash and bursting bubbles. Its monsters are a slime of lava, a hound, a fire bat, a scorpion, a ram, a golem and a walking volcano. "New dungeon" stays in the same place.
- **Main menu button:** above the game, and on the screen shown when a dungeon or fight ends. Leaving a dungeon with gear or gold, or a fight, asks first.
- **Mini map:** a circle in the top right corner of a dungeon. It shows only what has been on screen and fills in as you explore. M or the Map button shows the whole dungeon, without pausing. It marks you, chests (dull once open), the stairs and Sid, but no other monsters. What has been seen is kept in the browser only, and is gone after a reload.
- **Fight results:** every finished fight is one row in the `fights` table, and win, loss and draw totals are counted from it. Quitting or disconnecting, even during the countdown, is a loss. A fight cut off by the server stopping is not saved.
- **Not possible yet:** spending gold, or getting rid of items. `npm run give` also hands out gold.

## Tech

| Part | Choice | Installed version |
| --- | --- | --- |
| Game | Phaser | 4.3.0 |
| Server | Colyseus and Express on Node.js 22+ | 0.18.12 (browser SDK 0.18.11) |
| Data | PostgreSQL | 17 (local Docker image) |
| Language | TypeScript | 7.1.2 |
| Dev tools | Vite, tsx, concurrently | 8.4.6, 4.23.16, 10.1.0 |

```
npm install
cp .env.example .env   # replace the placeholder database password
docker compose up -d db
npm run dev      # API and game server on 2567, game on http://localhost:5173
npm test         # requires the local PostgreSQL service
npm run check    # type check
npm run build    # build the browser part
npm run give -- "Character name" iron-helm   # or: gold 100, xp 100. No arguments lists the items
```

To test a fight, sign in with two accounts in separate browser profiles and open the game in two visible windows side by side. Browsers pause hidden tabs.

If something does not start:

- **"password authentication failed":** Postgres reads the password in `.env` only when its storage is first created. After changing it, change it in the database too.
- **"Found another Vite dev process":** `npm run dev` is already running in another terminal.
- **"Could not reach the game server" on the sign-in page:** the game server is not running. Its error is in the `npm run dev` terminal.

### Working on it

- Each feature gets its own branch, such as `feat/armor-slots`, then a fast-forward merge into `main`. Commit messages follow [COMMIT_CONVENTIONS.md](./COMMIT_CONVENTIONS.md).
- `npm run dev` restarts the server on every change to its files, and the server applies new migrations to the local database when it starts. Finish a migration before saving it there.
- When something is finished, also update "Where we left off" in [README.md](./README.md).
- Never edit a migration that has been applied. Add the next number instead.
- To add an item, an effect, a rarity or an equipment slot, follow [ITEMS.md](./ITEMS.md). A test checks its table against the game.
- To run the slow online tests faster, run them in groups at the same time with `--test-name-pattern`, giving each group its own `TEST_PORT`.
- Tests that put a player or beetle at a fixed place must clear the map first, or a tree may stand there: `run.dungeon.map.map(row => row.replaceAll(/[ort]/g, '.'))`. Four tests failed this way.
- To check the pages without playing by hand, build a scratch copy where `trainer` from `test/trainer.ts` supplies the inputs in `main.ts`, and drive it in headless Chrome against a separate server port and a throwaway account.
- To check only how something looks, no server or account is needed. In a scratch copy, add code to the end of `main.ts` that makes a `Run`, puts the player where you want, calls `openGame(true)` and sets `net` to a plain object with that run's `snapshot()`, `dungeon`, `mine` and `monsters`. Build it, serve it, and take a screenshot with headless Chrome.
- The tests do not cover the browser pages. Check those by hand: an invisible arena once got through with every test passing.

### Files

| File | What it does |
| --- | --- |
| `src/server/auth.ts` | Account signup/sign-in, cookie sessions, and the character and item API |
| `src/server/characters.ts` | Saved characters: creating them, giving items, equipping, saving fight results |
| `src/server/database.ts` | PostgreSQL connection. Applies each file in `src/server/migrations/` once, at startup |
| `src/server/give.ts` | `npm run give`: developer tool that hands out items, gold and XP |
| `ITEMS.md` | How items, rarity and bonuses work, and a table of every item |
| `src/shared/items.ts` | Every item, its rarity and its bonuses, and how gear changes a fighter |
| `src/client/account.ts` | Sign-up/sign-in pages and character creation |
| `src/client/home.ts` | Main page after sign-in: character, record, gold and XP, and saving gear changes |
| `src/client/volcano.ts` | How the volcano looks. Works like `forest.ts` and shares its helpers |
| `src/client/volcano-monsters.ts` | The volcano's monsters |
| `src/client/minimap.ts` | The dungeon's map in the corner, and the large one |
| `src/client/gear.ts` | Slots, backpack, stats and comparison. Used by the main page and the dungeon's gear menu |
| `src/shared/dungeon.ts` | Random rooms, hallways, trees and bushes from a seed. The same seed always gives the same map |
| `src/client/forest.ts` | How dungeons look: pines, plants to cut, ground, edges, castle ruins, vines, mist and fireflies. Draws from the map and its ruined rooms |
| `src/shared/rules.ts` | Combat rules, stats, the arena map, and every tuning number (`RULES`) |
| `src/shared/fight.ts` | The whole match as the server sees it: rounds, hits, lag compensation |
| `src/shared/run.ts` | One player's trip through a dungeon as the server sees it: monsters, hits, XP, bushes, gold |
| `src/shared/beetle.ts` | Every monster: the horned beetle, the forest monsters and Sid. How they behave, their stats and tuning numbers (`BEETLE`, `FOREST`, `BOSS`) |
| `src/shared/controls.ts` | Checks and queues a player's inputs, and stops speed hacks. Used by fights and dungeons |
| `src/server/index.ts` | Account API and Colyseus rooms that run matches and dungeons |
| `src/client/net.ts` | Prediction, correction and smoothing. No browser APIs, so test bots use it too |
| `src/client/main.ts` | Phaser drawing, keyboard, mouse, sound and the page around the game |
| `src/client/art.ts` | All the art. The hero is drawn in layers, one for each piece of gear. Icons are written as text |
| `test/` | `rules.test.ts`, `dungeon.test.ts`, `run.test.ts` and `online.test.ts`. `trainer.ts` is a bot that plays dungeons |

### Rules for the code

1. **The server decides every result:** hits, damage, loot, XP, gold and wagers. The browser only sends inputs. Dungeon loot gets wagered later, so cheating in a dungeon would ruin the arena.
2. **Shared code stays pure.** Nothing in `src/shared` may draw, use the network, read a clock or call `Math.random`. Random rolls need a seeded generator.
3. **Trust nothing from the browser.** Check and limit every message.
4. **Rules run in fixed steps,** 60 a second. Times in `RULES` are in ticks.
5. **`stepPlayer` changes only its own player.** The browser replays it to correct itself, so it must never touch the opponent.

### How the netcode works

- The browser sends one input per tick. The server runs 60 steps a second and sends 30 snapshots.
- Your fighter moves at once. When a snapshot arrives, the browser starts from it and replays the inputs the server has not seen yet.
- The opponent is drawn 100 ms in the past, so they move smoothly.
- The server checks a swing against where the attacker saw the target, up to 300 ms back. Blocking is judged live, in the defender's favour.
- Each player gets no more steps than time has passed, which stops speed hacks. A player who goes quiet for more than 6 ticks is moved on with no input, so nobody can freeze time.
- This is hand-written and uses plain Colyseus messages. Colyseus 0.18 also has its own prediction tools, which the project does not use.

## Approved feel

The developer likes these numbers. Do not change them without asking.

| Setting | Value |
| --- | --- |
| Walk speed | 1.3 pixels per tick (0.4x while blocking, 0.35x while swinging). 0.45x in plants that are not cut (`brushWalk`), approved on 27 December 2026 |
| Sword | 4 ticks windup, 8 active, 9 recovery; reach 19 pixels |
| Guard | About 3 seconds of holding; each blocked hit costs 18 of 100 |
| Stagger | 32 ticks after hitting a shield, 40 after a guard break |
| Player stats at level L | Health 40 + 12(L-1), attack 5 + 2(L-1), defense 2(L-1) |
| Damage | attack x 12 / (12 + defense), rounded, at least 1 |

The room is 240 x 176 world pixels, or 15 x 11 tiles of 16. It is drawn at 480 x 352 (`DETAIL` in `art.ts`).

## Known limits

- A dungeon snapshot holds every monster, about 200 KB a second as JSON with 38 of them. Fine on one computer, but send only the ones near the player before going online.
- Item bonuses in `src/shared/items.ts` are first guesses, not approved numbers. Starter gear adds nothing, so the approved feel is unchanged.
- Amulets show only from the front, and rings as a small dot on the hand. The backpack icons are still in the older, coarser style.
- Every account can create one level-1 character. XP is loaded from PostgreSQL by the server, and the level follows from it; only monsters give XP.
- Account email verification and password reset are not implemented. The self-managed auth is a project MVP, not ready for public signup.
- The current session cookie requires the frontend and API to share a site; production must use HTTPS and `NODE_ENV=production`.
- A character can be in only one arena at a time. The server tracks this in memory, so running several server processes would need shared tracking.
- Dropping the connection loses the fight, and there is no way to rejoin.
- Keyboard and mouse only. The solo prototype has touch controls, but this project does not.
- Colyseus's optional sign-in package is not used. Check dependency advisories and review deployment security before going public.

## Step 4 notes: dungeons

This is the proposed plan, not agreed yet. The developer chose to start with generation only and to keep it simple.

- Many connected rooms, always with a path to the exit
- Three monsters: the horned beetle, a fast weak one that attacks in groups, and one that shoots from a distance
- Chests and drops with gold, weapons, armor and shields
- A boss room guarding the best chest and the exit
- The server creates the dungeon and rolls the loot
- Items, gold and XP are saved on the character. Give loot with `grantItem` in `characters.ts`.

**How generation works now**

- `makeDungeon(seed)` in `dungeon.ts` uses a 5 x 5 grid of places, 20 x 16 tiles each with 14 tiles between them. A place holds at most one room, 15 to 20 tiles wide and 13 to 16 high.
- The second room leads off the first and the third off the second. Every later room leads off any earlier one, so there are branches and dead ends.
- The stairs are in the room the most hallways from the start, always at least two.
- Hallways are 10 tiles wide (`WIDE`); the developer asked for this. They turn only in the gaps between places, so they never touch each other or another room.
- `soften` then takes out the straight lines: it fills corners with slopes of up to 5 tiles, lets walls bulge out by one tile, and puts up to five stumps or boulders in each room after the first. It has its own rolls, apart from the layout's.
- The browser draws the forest in pieces of 16 x 16 tiles around the player (`grow` in `main.ts`), because a whole map would be too big a picture.
- `makeDungeon(seed, biome)` also makes volcanoes: the same rooms, then `melt` adds pools of lava (`POOLS`), map tile `l`. You can walk into it, so prediction does not change; `Run` does the burning (`LAVA`). Two dry tiles stay around each pool.
- The volcano's pieces are see-through where there is lava. Two pictures move below them (`heat` in `main.ts`).
- To add another biome: `BIOMES` in `dungeon.ts`, its scenery in a file like `volcano.ts`, `place` in `main.ts`, colors in `minimap.ts`, monsters in `beetle.ts`, and a button.
- Map tiles are `.` floor, `#` wall, `t` the trunk of a tree, `o` a stump or boulder, `r` a piece of castle ruin, and `1` to `4` half tiles, which are solid in one corner. Always test walls with `solid` in `rules.ts`, never by looking for `.`.
- `move` slides along slopes and around trees, stumps and boulders. Straight walls still just stop you, so the arena feels the same. A beetle that charges into any of these is stunned.
- The result also lists the rooms, in tiles, for placing monsters and chests later.
- The server picks the number and sends it; the browser makes the same map from it. So a player could work out the whole map, and loot must never be rolled from that number.
- `obstruct` then adds trees, stumps and boulders everywhere, about 500 pines in a dungeon (`WOODED`). One free tile stays between any two things and beside a wall, two around the stairs because Sid is 24 pixels wide, and four around the start, stairs and chests. Beetles that charge into a tree are stunned, and cannot see you behind one.
- `sprout` lists the bushes to cut, about 600 in a dungeon (`BUSHY`). They are not map tiles, because you can walk through them, slowly: `brush` tells `stepPlayer` where, in the server and in the browser's prediction. Monsters are not slowed. `Run` rolls what they leave (`BUSH` in `run.ts`: 2.5% a heart worth a tenth of your health, 3.5% a coin) from its secret number. Drops lie there until you walk over them, and a heart waits while your health is full. The developer played with these numbers and approved them.
- There are six kinds of pine in three sizes, also around the edges (`PINES`, `SIZES` and `pine` in `forest.ts`). They stand in groves with clearings between. The developer turned down flat pines in rows with clashing colors (blue, orange) on bare dirt: keep to matching dark greens, ragged branches and a shaded floor.
- Trees turn see-through while you, a monster or something to pick up is behind them (`reveal` in `main.ts`).
- The result also lists the chests, one in the middle of each dead-end room. There is always at least one, usually 3 to 5. `Run` keeps which are open and sends that in each snapshot. The heart's size and the share of chests with gear are `CHEST` in `run.ts`: half, with at least one in every dungeon. That share is a first guess.
- Luck points say how often chests hold each item. `luckOf` in `items.ts` works them out from the item's bonuses, so the strongest gear is the hardest to find: leather most often, the cursed greatsword least. The numbers are first guesses and do not depend on level. See [ITEMS.md](./ITEMS.md#luck).
- The server rolls loot from its own secret number and tells the browser what a chest held only once it is open. `saveRun` in `characters.ts` saves a dungeon's gear and gold, and what the player wears, all together.
- To see a map again, call `makeDungeon` with the number shown above the game. The page cannot open a chosen number yet.

**How dungeons run**

- Each player gets a private `dungeon` room, which steps a `Run`. It sends the same snapshots as a fight plus a `dungeon` part, so `NetGame` handles both.
- Asking for a new dungeon reuses the `rematch` message and works at any time, but at most once a second.
- While the gear menu is open, `Run` is paused: nothing moves and inputs wait, but ticks go on because the browser keeps its clock by them. The browser stops sending inputs, so nothing jumps on return.
- `Run` holds its own copy of the player's items. The server sends them only when the menu opens or gear changes, not in snapshots. Each item found gets its database id at once, so it can be worn before it is saved.
- Putting on gear that adds health raises the maximum only, so swapping never heals.
- One swing can hit several monsters, each once. Hits are checked against where the player saw the monster, as in the arena.

**Sid, the boss** (`BOSS` and `boss` in `beetle.ts`)

- He stands just behind the stairs, alone in that room, and does nothing until he sees you. After about two seconds more he charges like a beetle or lets out a big fart that hits everything around him. In the code it is still `slam`. A red circle shows how far it reaches. A raised shield facing him stops both.
- Each fart leaves a cloud behind him, on the side away from you, and so does the start of each charge. Below half health he leaves them all along his charge. A cloud stays 2.5 seconds and takes 5% of full health about twice a second. No shield helps, but in front of him you are out of it. They are `gas` on the monster. The numbers are first guesses.
- While he waits he lets out small ones, for show only. The sound is `fart` in `main.ts`.
- Below half health he turns red, moves faster and warns for a shorter time.
- He has 3.5 times a beetle's health and gives 40 XP times his level and all your health back. These numbers are first guesses.
- He drops the Zelda master sword if you do not have one yet. As with other finds, it is kept only by taking the stairs. The stairs are open while he lives, so you can leave without beating him, also by accident during the fight.
- Its one-hit kills work in dungeons only, like all effects. In the arena it is a +6 attack sword.
- Start the server with `BOSS=off` to leave him out. The online tests do.

**Fenrir, the boss of the volcano** (`WOLF` in `beetle.ts`, art in `volcano-monsters.ts`)

- He squats his boulder by the stairs until he sees you. From more than 60 pixels away he usually squats it twice and throws it at where you stand. A red circle shows where it lands, 52 ticks later. Close by he slams it down, and he can charge like Sid.
- Below half health he throws three, one after another: one at you and one on each side.
- A shield facing him stops a boulder. That does not stun him, unlike a blocked charge or slam.
- Boulders in the air are `rocks` on the monster, and fly over walls and trees. They vanish when he dies.
- To add another boss: `BOSSES` in `beetle.ts`, who gets it in `begin` in `run.ts`, and frames named `boss-<kind>-...`.

**Forest monsters** (`FOREST` and `forester` in `beetle.ts`)

| Monster | XP | Health | Damage at level 1 | How it fights |
| --- | --- | --- | --- | --- |
| Sporeling, a walking mushroom | 1 | 10 | 3 | Slow, with a short hop at you |
| Wolf | 2 | 20 | 4 | Fast, lunges from further away |
| Bat | 1 | 10 | 3 | Swerves from side to side, then dives |
| Spider | 2 | 20 | 4 | Quickest walker, bites from close by after a short warning |
| Boar | 3 | 30 | 6 | Charges as far as a beetle. A tree stuns it for longer |
| Bear | 5 | 50 | 7 | The toughest. Slams in a red circle when you are close, charges when you are not |
| Stumpling, a tree stump | 3 | 30 | 6 | Very slow, slams the ground in a red circle |

- XP is multiplied by the level, as for beetles. They run through the same steps as the beetle (`stepBeetle`), without a shell. A shield stops all of them.
- They give back 6% of full health for each XP, a beetle 25%. The healing effect of gear shrinks with it.
- They guard three of four rooms, and `roam` in `run.ts` puts more anywhere on open floor, also in hallways, never near the start or in Sid's room. The kinds take turns. They start at least five tiles apart, and most see you from about seven, so two can come at once.
- Sid does not follow the health rule: 140 health for 40 XP at level 1.
- A body wider than a tile is also checked between its corners (`stuck` in `rules.ts`). Before that, Sid walked through trees.

**The horned beetle** is ported from the solo prototype with its numbers. The developer likes how fighting it feels, so do not change that without asking. What is different or new here:

- It ignores players more than 120 pixels away or behind a wall, so beetles in other rooms stay put.
- A blocked charge costs 18 guard, like a blocked sword hit, and can break your guard. The prototype had no guard.
- After a hit you are safe for 30 ticks, as in the arena, not the prototype's 45.
- Player health is the approved arena value, twice the prototype's.
- Without XP gear, every level takes 25 beetles of your own level, but beetles are few now. A cleared dungeon gives about 93 XP at level 1, up from 44 when there were only beetles, and Sid 40 more. So clearing everything is more than a level at level 1.
- In simulation, at levels 1, 5 and 10: a bot that always blocks wins every dungeon, one that blocks about 70% of the time wins 98% or more, and one that only swings never wins. With the 10-tile paths, a win takes the blocking bot about 3.5 to 4.5 minutes. The other two bots were last measured with the old 3-tile paths. Without the healing, the 70% bot won only about 20%.

**After the forest became dense,** a level 1 bot that always blocks, in starter gear, won 20 of 20 dungeons without Sid, in about 4 minutes each. With Sid it won 5 of 20. On `main`, before the trees, it won 3 of 30, so they do not seem to make him harder. These are small samples. With the forest monsters, and a bot that now also blocks slams, it won 30 of 30 both with and without Sid, in about 5 minutes. That is mostly the better bot, so do not compare it with the older numbers.

## Links

These pages are private to the developer's Claude account, so a coding tool may not be able to open them.

- [Whiteboard with the full plan](https://claude.ai/artifact/F5Q3cVRx9tvtWWU2Ti7Nra)
- [Solo combat prototype with the beetle](https://claude.ai/artifact/QbJphQ3h1hVSpN1duaDWhq)

## Next session

**Built last: a fatter Sid in a robe, who farts,** asked for on 27 December 2026. Not played yet. Ask whether the clouds hurt enough, whether they last too long, and whether the sound is right. The bot still won 30 of 30 in the forest.

**Built before that: the volcano and its boss Fenrir,** asked for on 27 December 2026. The developer has not said yet how they play. A level 1 bot in starter gear, which walks out of the circles, won 29 of 30, and 30 of 30 in the forest. Ask:

- whether lava should burn more, less or not at all, and whether monsters should burn too
- whether the volcano should be harder than the forest, give better loot, or need a certain level. It is the same for now
- whether Fenrir should drop something of his own. He drops the master sword, like Sid
- whether its beetles should have their own look

**Built before the volcano: the mini map,** asked for by the developer on 27 December 2026. Claude chose its size, colors and marks, that it hides unseen places, and that the large map does not pause. Ask what they think of these.

**Next step: points at level-up.** Suggested by Claude and not yet confirmed, so ask first. Players will put points from levelling up into health, attack, luck and mana, and see them on the main page. Built so far: only the columns `stat_health`, `stat_attack`, `stat_luck` (migration 007) and `stat_mana` (008) on `characters`. They hold the points put in, not totals, and start at 0. No code reads or changes them yet.

Suggested plan:

1. Load the four columns with the character, and work out the points left: the level minus 1, minus the points spent.
2. Add the points to `stats` or `loadoutOf`, so that dungeons, the main page and the gear menu all agree. Decide about the arena first, because both of its players use the same functions.
3. Add a server call that spends one point. It must lock the character row and check that a point is left, as `setEquipped` does.
4. Show the points left on the main page, with a button for each stat: +6 health, +1 attack, +4 mana. Show luck, but locked until it does something, so nobody wastes a point.

How stats work today:

- There are four: health, attack, defense and mana. The level sets them, always the same way, and worn gear adds to them. Players choose nothing when they level up.
- Level 1 has 40 health, 5 attack, 0 defense and 20 mana. Each level adds 12, 2, 2 and 4. Health, attack and defense are approved numbers, so changing them needs a yes.
- `stats` in `rules.ts` works them out and `loadoutOf` in `items.ts` adds up the gear. The server, the main page and the gear menu all use both, so a new source of stats belongs there.
- Speed, double damage and the other effects come only from gear and work only in dungeons.
- The database saves XP, gold, items and the points put into each stat, but not the totals. The server must check anything a player chooses or buys.

Decided: points come on top of the automatic growth and do not replace it.

Start from the guessed numbers under [Suggested, not confirmed](#suggested-not-confirmed), and check them by playing. Still open:

1. What does luck do?
2. Can points be moved after they are spent?
3. If gold buys stats, what is the limit? Bushes give about 20 gold in a dungeon if you cut them all.
4. Do points count in the arena, and can items give luck too? Training is meant to decide fights, so this changes the balance.

Put off by the developer, to revisit later: whether defense becomes a stat that takes points. Until then it grows with the level and gear only.

**Built before the forest: mana and the spin attack.** The developer agreed to these numbers, but has not played with them yet:

- 20 mana at level 1 and 4 more for each level. A spin costs 10. Mana comes back at 1 a second, plus 4 for each monster beaten. The numbers are in `RULES`; the amount for each level is in `stats`.
- A spin hits everything within 24 pixels once, for the damage of a normal hit, and pushes it outward. It also goes through beetle shells. That last part was added while building, because most rooms have only one beetle, so check it with the developer.
- Mana works in dungeons only. `Run` hands it out and `spawn` gives none, so nobody can spin in the arena.
- `stat_mana` (migration 008) holds points put into mana. The plan is 4 mana for each point. Nothing uses it yet, like the other stat columns.

**Built before the mini map: forest monsters.** Merged into `main` on 27 December 2026. The developer has not said yet how they play. They had put a second monster on hold, then asked for these. Ask:

- whether they are the right strength, and whether there are enough of them now
- whether levels come too fast
- whether Sid is harder now that trees stop him

**Built before that: the pine forest, and plants to cut.** Played and approved by the developer on 27 December 2026. What they asked for, in order: bushes that give health and maybe a gold coin; leafy plants instead of round bushes, with many trees in the way; more pines and plants, hard to walk through; only pines, twice as many; six kinds of tree; then a redraw, because the trees looked terrible and not like a forest. Still open:

- whether gold should be lost when you die. Claude chose this, and the developer has not said otherwise
- whether beetles should be slowed by plants too

**Earlier forest work: castle ruins and vines.** The art is in `src/client/forest.ts`.

- Sid's room and about a third of the others are ruins (`ruins` in `dungeon.ts`), never the first room.
- Each has broken walls or columns near its corners. They are solid: map tile `r`. Beetles that charge into them are stunned.
- For looks only: a castle wall with windows and banners behind the north side, old paving and rubble.
- Vines grow on the stone, creep over the ground and hang from trees, also outside the ruins.

Suggested next, not confirmed: stairs and chests that fit the ruins, a camp for Sid, landmarks such as a pond or a giant tree, and small animals.

**Built earlier: Sid the boss, with his sword, and item luck.** The developer plans to add more items that use luck. Still to decide about Sid:

- Should the stairs stay locked until he is beaten? They are open now, so a player can step on them by accident during the fight and miss the sword. If they lock, every dungeon needs a win against him. In simulation, a bot that never blocks always lost to him.
- Should the master sword also beat players with one hit in the arena? It does not now.
- With the sword, Sid falls to one hit for 40 XP times his level in every dungeon. That may be too fast.
- "Zelda" is Nintendo's name, so rename the sword before the game goes public.

**Built earlier: item rarity,** with colors, a glow on weapons and better bonuses. How it works is in [ITEMS.md](./ITEMS.md). Ask what the developer thinks of:

- which rarity each item has. They were picked from the old chest odds, before luck decided these, so some no longer match how hard an item is to find. Also, only two legendary items can be found, and no weapon or shield is legendary
- how much stronger rare gear is, which also counts in the arena
- the colors and the glow

The developer expects the way an item gets its rarity to change. `newRarity` in `items.ts` is the one place to do it. They turned down small icons in the corner of the game and want names there.

Built on 27 December 2026 and merged into `main`: the gear menu in dungeons, 31 more items for chests, names and bonuses of gear on screen, and forest dungeons with slopes and 10-tile paths. The developer plans to bring their own item ideas later. "Usable" was read as gear you wear; items used with a key press, such as potions or bombs, do not exist yet.

Ask what the developer noticed while playing. Open points about the forest:

- The developer said they did not like the border of the map, then asked for wider paths instead. The row of bushes along the edge is still there, now in darker greens. It is not clear whether it still bothers them.
- Chests and stairs still have their old look. The stairs were hidden under the forest ground until 27 December 2026, so there seemed to be no way to finish a dungeon. Anything new that lies on the ground needs a depth above 0 in `main.ts`.
- Whether the mist is too strong or too weak.
- Whether hiding behind the ruins makes Sid too easy. He stops chasing when he cannot see you.
- Whether walking into a new room stutters, because the ruins add more to draw.

Not yet tried in live play, only in tests:

- The bat, spider, boar and bear, the spin attack and mana, Sid's fight among the ruins, and the odds of finding items by luck.
- The new items and their effects. All their numbers are first guesses.
- Opening the gear menu while a beetle charges. Everything should freeze, then carry on from the same spot.
- Beetle hits while wearing the crystal: number, knockback and stagger, but no health lost.
- Whether 2.5 times the speed is comfortable in hallways. It is `speed` in `items.ts`.

Suggested but not confirmed:

1. Redraw the item icons in the newer art style.
2. Make better gear more likely at higher levels.
3. Check by playing: how often gear drops, its rarities, and +10 health for hearts. All are first guesses.

On hold, by the developer's choice: the market, including selling items for gold. Do not suggest it as the next step.

Every main page piece suggested so far is built.

Keep this file current. When something is decided, move it out of the open questions, and tick off steps as they are finished.
