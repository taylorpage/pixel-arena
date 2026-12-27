# Pixel arena: online 1v1

Step 2 of the plan: does the fight still feel good over a real connection?

## Run it

You need Node.js 22 or newer.

    npm install
    npm run dev

Open http://localhost:5173 in two windows, side by side, and press **Find a fight** in both.
Keep both windows visible, because browsers pause hidden tabs. Click a window to control its fighter.
The **Fake lag** slider works during a fight, and each window has its own.

## Where things are

| File | What it does |
| --- | --- |
| `src/shared/rules.ts` | Combat rules, stats and every tuning number (`RULES`) |
| `src/shared/fight.ts` | The whole match as the server sees it: rounds, hits, lag compensation, input checks |
| `src/server/index.ts` | Colyseus room that runs the fight 60 times a second and sends 30 updates |
| `src/client/net.ts` | Prediction, correction and smoothing |
| `src/client/main.ts` | Phaser drawing, keyboard, sound and the page |
| `src/client/art.ts` | Placeholder sprites, written as text |

## How lag is hidden

- Your fighter moves at once. When the server answers, the browser starts from its result and replays the inputs it has not seen yet.
- The opponent is drawn 100 ms in the past, so they move smoothly.
- The server checks your swing against where you saw the opponent, up to 300 ms back. Blocking is judged live, in the defender's favour.
- Hits only count when the server says so, so damage appears about one round trip after you swing.

## Commands

- `npm test`: rule tests, plus bots fighting through the real server with fake lag (about 45 seconds)
- `npm run check`: type check
- `npm run build`: build the browser part. Set `VITE_SERVER=wss://your-server` first for a remote server.

## Contributing

See [COMMIT_CONVENTIONS.md](./COMMIT_CONVENTIONS.md) for the commit message format and guidance.

## Not here yet

- Players choose their own level. That is for testing only: once accounts exist, the server must load it from the database (see `join` in `fight.ts`).
- No accounts, wagers, matchmaking by power, or reconnecting after a dropped connection (dropping out loses the fight).
- `npm audit` lists issues in Colyseus's own sign-in dependencies. This project does not use sign-in yet; check again before going public.
