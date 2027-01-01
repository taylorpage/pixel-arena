# Pixel arena

An online 2D pixel game in the browser. Create a character, train it in random dungeons, and fight other players in the arena. For decisions, progress and what comes next, see [PROJECT.md](./PROJECT.md). For items and their rarity, see [ITEMS.md](./ITEMS.md).

## Where we left off

Last updated 27 December 2026.

**Works today**

- Accounts, one character each, levels, gear and a backpack, all saved
- The arena: online 1v1 in real time
- Two kinds of random dungeon, chosen on the main page:
  - The pine forest, with seven kinds of monsters, horned beetles, and Sid, a fat man in a robe whose farts leave clouds that hurt
  - The volcano, with lava that burns, seven monsters of its own, beetles, and Fenrir, a wolf who squats lava boulders and throws them
- Chests, plants to cut, mana and a spin attack, a mini map (M) and a gear menu (I)

**Built last:** the volcano, then Fenrir, then Sid's robe and gas. None has been judged by playing yet: how much the lava and the gas hurt, how hard Fenrir is, and whether he should drop something of his own.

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
To explore a dungeon, press **Explore the pine forest** or **Explore the volcano**. The controls are listed below the game.

The **Fake lag** slider works during a fight, and each window has its own.

## Where things are

| File | What it does |
| --- | --- |
| `src/shared/rules.ts` | Combat rules, stats and every tuning number (`RULES`) |
| `src/shared/items.ts` | Every item, its rarity and its bonuses, and how gear changes a fighter |
| `src/shared/fight.ts` | The whole match as the server sees it: rounds, hits, lag compensation |
| `src/client/gear.ts` | Slots, backpack and stats, on the main page and in the dungeon's gear menu |
| `src/shared/run.ts` | A trip through a dungeon as the server sees it: monsters, hits, XP, bushes, gold |
| `src/shared/beetle.ts` | Every monster and both bosses: behaviour, stats and tuning numbers |
| `src/shared/dungeon.ts` | Random rooms, hallways, trees, bushes and lava from a seed |
| `src/shared/controls.ts` | Checks and queues a player's inputs, and stops speed hacks |
| `src/server/index.ts` | Colyseus rooms (arena and dungeon) and account API |
| `src/server/auth.ts` | Email/password accounts, sessions and character creation |
| `src/server/characters.ts` | Saved characters: creating them, giving items, equipping |
| `src/server/database.ts` | PostgreSQL connection; applies `src/server/migrations/` at startup |
| `src/client/net.ts` | Prediction, correction and smoothing |
| `src/client/account.ts` | Sign-up/sign-in pages and character creation |
| `src/client/home.ts` | Main page: character, stats and items |
| `src/client/main.ts` | Phaser drawing, keyboard, mouse, sound and the game page |
| `src/client/art.ts` | The hero, gear, forest monsters and Sid |
| `src/client/forest.ts` | How the pine forest looks |
| `src/client/volcano.ts` | How the volcano looks |
| `src/client/volcano-monsters.ts` | The volcano's monsters and Fenrir |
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
