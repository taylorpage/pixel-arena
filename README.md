# Pixel arena

An online 2D pixel game in the browser. Create a character, train it in random dungeons, and fight other players in the arena. For decisions, progress and what comes next, see [PROJECT.md](./PROJECT.md). For items and their rarity, see [ITEMS.md](./ITEMS.md).

## Where we left off

Last updated 1 January 2027.

**Works today**

- Accounts, one character each, levels, gear and a backpack, all saved
- The arena: online 1v1 in real time
- Random dungeons: a pine forest that ends at a castle, guarded by a knight who has the key, which you explore to find the way out, with seven kinds of monsters and horned beetles
- Chests, plants to cut, mana and a spin attack, a mini map (M) and a gear menu (I)
- A slot for one usable item (Q or middle click), such as a healing potion

**Last change:** skeletons climb out of graves in the cold wood when you come close. They are the first of the new enemies, which will replace all but the knight. Before that, the forest changes its look from one section of a dungeon to the next: pine forest, a mossy swamp, a cold wood with graves, and golden larches on an old battlefield. Before that, you can attach one usable item and use it with Q, middle click or its button. The first is a healing potion, which every new character starts with. A testing item, the courtyard crystal, takes you straight to the castle's courtyard. Before that, the castle was made to look old, inside and at its front, with crumbling walls and the forest growing in. Before that, a big knight guards the castle's gate. Beat him to get the key to its door. Before that, dungeons got longer. Narrow side trails leave the forest's main paths, and the forest ends at a long courtyard and the gate of a castle, which you explore to find the stairs out. The Swift feather, a testing item, now walks through everything. The volcano and both bosses were removed before that.

**Suggested next:** points to spend on health, attack, luck and mana at each level. The database columns exist, but nothing uses them yet.

**To pick it up again:** start the game as below, then read [Next session](./PROJECT.md#next-session) in PROJECT.md. It has the plan, the open questions and what still needs trying out.

## Run it

You need Node.js 22 or newer.

    cp .env.example .env
    # Change the placeholder database password in .env.
    docker compose up -d db
    npm install
    npm run dev

Open http://localhost:5173, create an account with an email and a password of at least 12 characters, then create a character. Accounts use a seven-day session cookie; characters start at level 1 and are saved in PostgreSQL. Email verification and password recovery are not implemented yet.

To test a fight, sign in with two accounts in separate browser profiles, open both pages side by side, press **Enter the arena** and then **Find a fight** in each. Keep both windows visible, because browsers pause hidden tabs. Click a window to control its fighter.
To explore a dungeon, press **Explore a random dungeon**. The controls are listed below the game.

The **Fake lag** slider works during a fight, and each window has its own.

## Where things are

| File | What it does |
| --- | --- |
| `src/shared/rules.ts` | Combat rules, stats and every tuning number (`RULES`) |
| `src/shared/items.ts` | Every item, its rarity and its bonuses, and how gear changes a fighter |
| `src/shared/fight.ts` | The whole match as the server sees it: rounds, hits, lag compensation |
| `src/client/gear.ts` | Slots, backpack and stats, on the main page and in the dungeon's gear menu |
| `src/shared/run.ts` | A trip through a dungeon as the server sees it: monsters, hits, XP, bushes, gold |
| `src/shared/beetle.ts` | Every monster: behaviour, stats and tuning numbers |
| `src/shared/dungeon.ts` | Random rooms, hallways, trees and bushes from a seed |
| `src/shared/controls.ts` | Checks and queues a player's inputs, and stops speed hacks |
| `src/server/index.ts` | Colyseus rooms (arena and dungeon) and account API |
| `src/server/auth.ts` | Email/password accounts, sessions and character creation |
| `src/server/characters.ts` | Saved characters: creating them, giving items, equipping |
| `src/server/database.ts` | PostgreSQL connection; applies `src/server/migrations/` at startup |
| `src/client/net.ts` | Prediction, correction and smoothing |
| `src/client/account.ts` | Sign-up/sign-in pages and character creation |
| `src/client/home.ts` | Main page: character, stats and items |
| `src/client/main.ts` | Phaser drawing, keyboard, mouse, sound and the game page |
| `src/client/art.ts` | The hero, gear and forest monsters |
| `src/client/forest.ts` | How the pine forest looks |
| `src/client/minimap.ts` | The dungeon's map |

## How lag is hidden

- Your fighter moves at once. When the server answers, the browser starts from its result and replays the inputs it has not seen yet.
- The opponent is drawn 100 ms in the past, so they move smoothly.
- The server checks your swing against where you saw the opponent, up to 300 ms back. Blocking is judged live, in the defender's favour.
- Hits only count when the server says so, so damage appears about one round trip after you swing.

## Commands

- `npm test`: rule, dungeon and account tests, plus authenticated bots fighting through the real server with fake lag (about a minute; PostgreSQL must be running)
- `npm run check`: type check
- `npm run give -- "Character name" iron-sword`: give a character an item, or `gold 100` or `xp 100`. For development. Run it with no arguments to list the items.
- `npm run build`: build the browser part. For deployment, keep the frontend and API on the same site for the current `SameSite=Lax` session cookie, set `CLIENT_ORIGIN` to the frontend origin, set `NODE_ENV=production`, set `TRUST_PROXY_HOPS` to the number of reverse proxies in front of the server (so sign-in limits apply per player), and configure `VITE_SERVER` and `VITE_API`.

## Contributing

See [COMMIT_CONVENTIONS.md](./COMMIT_CONVENTIONS.md) for the commit message format and guidance.

## Not here yet

- No email verification or password reset yet. Add these before opening account signup to the public.
- No points to spend at level-up, and nothing to spend gold on.
- No wagers, matchmaking by power, or reconnecting after a dropped connection (dropping out loses the fight).
- Colyseus's optional sign-in package is not used. The current account system is a project-owned MVP with no email verification or password reset; add account recovery and review deployment security before opening signup publicly.
