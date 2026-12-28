import 'dotenv/config';
import { randomInt, randomUUID } from 'node:crypto';
import { defineRoom, defineServer, ErrorCode, Room, ServerError, type Client } from 'colyseus';
import { accountFromCookie, configureAuthRoutes, isAllowedClientOrigin } from './auth.js';
import { addXp, saveFight, saveRun } from './characters.js';
import { closeDatabase, initializeDatabase } from './database.js';
import { BIOMES } from '../shared/dungeon.js';
import { Fight } from '../shared/fight.js';
import { gearOf, gearRarity, loadoutOf, type Character, type Slot } from '../shared/items.js';
import { TPS } from '../shared/rules.js';
import { Run } from '../shared/run.js';

// Which connection each character is playing on, so nobody can fight themselves
// or train in a dungeon while they fight.
// Held in memory: running several server processes would need this in the database or Redis.
const playing = new Map<string, string>(); // character id -> session id
const alreadyPlaying = () => new ServerError(409, 'This character is already in an arena or a dungeon.');

// Lets in signed-in players with a character, each in one room at a time.
abstract class PlayRoom extends Room {
  maxMessagesPerSecond = 300;
  saving: Promise<void> = Promise.resolve();

  // Static, so it runs before a seat is reserved. Otherwise signed-out visitors could fill up rooms.
  static async onAuth(_token: string, _options: unknown, context: { headers: Headers }) {
    const account = isAllowedClientOrigin(context.headers.get('origin'))
      ? await accountFromCookie(context.headers.get('cookie')) : null;
    if (!account?.character) throw new ServerError(ErrorCode.AUTH_FAILED, 'Sign in and create a character to play.');
    if (playing.has(account.character.id)) throw alreadyPlaying();
    return account.character;
  }
  claim(client: Client, character: Character) {
    // Checked again here, because two windows can pass onAuth at the same moment.
    if (playing.has(character.id)) throw alreadyPlaying();
    playing.set(character.id, client.sessionId);
  }
  release(client: Client) {
    // Leaving also runs when joining was refused, so only release a character this connection holds.
    const id = (client.auth as Character).id;
    if (playing.get(id) === client.sessionId) playing.delete(id);
  }
  onDispose() { return this.saving; }
}

class ArenaRoom extends PlayRoom {
  maxClients = 2;
  fight = new Fight();
  characters = new Map<string, string>(); // session id -> character id
  closing = false;

  messages = {
    input: (client: Client, m: unknown) => this.fight.input(client.sessionId, m),
    rematch: (client: Client) => this.fight.rematch(client.sessionId),
    ping: (client: Client, m: unknown) => client.send('pong', m),
  };

  onCreate() {
    this.fight.onEnd = (fighters, winner) => {
      if (this.closing) return; // the server is stopping, so nobody really lost
      const [red, blue] = fighters.map(id => this.characters.get(id)!);
      this.saving = saveFight(red, blue, winner).catch(error => console.error('Could not save a fight result.', error));
    };
    this.setFixedTimestep(() => {
      this.fight.step();
      if (this.fight.tick % 2 === 0) this.broadcast('snap', this.fight.snapshot()); // 30 a second
    }, TPS);
  }
  onJoin(client: Client, _options: unknown, character: Character) {
    this.claim(client, character);
    this.characters.set(client.sessionId, character.id);
    this.fight.join(client.sessionId, loadoutOf(character), character.name, gearOf(character.items), gearRarity(character.items));
  }
  async onLeave(client: Client) {
    this.release(client);
    this.fight.leave(client.sessionId);
    this.characters.delete(client.sessionId);
    await this.saving; // the connection closes after this, so the main page then loads a record that includes this fight
  }
  onBeforeShutdown() {
    this.closing = true;
    super.onBeforeShutdown();
  }
}

// One player training alone. XP is saved as each monster dies, so it is never lost by dying, leaving or a crash.
// Gold, and gear found or changed, are saved only when they take the stairs.
class DungeonRoom extends PlayRoom {
  maxClients = 1;
  run?: Run;

  messages = {
    input: (_client: Client, m: unknown) => this.run?.input(m),
    rematch: () => this.run?.again(),
    // The gear menu: opening it pauses. Both answer with every item, which would be too much for each snapshot.
    pause: (client: Client, on: unknown) => { this.run?.pause(on === true); if (on === true) this.sendItems(client); },
    equip: (client: Client, m: any) => { this.run?.equip(String(m?.id), (m?.slot || null) as Slot | null); this.sendItems(client); },
    ping: (client: Client, m: unknown) => client.send('pong', m),
  };

  onCreate() {
    this.setFixedTimestep(() => {
      if (!this.run) return;
      this.run.step();
      if (this.run.tick % 2 === 0) this.broadcast('snap', this.run.snapshot());
    }, TPS);
  }
  onJoin(client: Client, options: { biome?: unknown } | undefined, character: Character) {
    this.claim(client, character);
    this.run = new Run(client.sessionId, character.name, character.items, character.xp,
      () => 1 + Math.floor(Math.random() * 999_999), () => randomInt(2 ** 32), randomUUID, process.env.BOSS !== 'off', BIOMES.find(b => b === options?.biome));
    this.run.onXp = amount => {
      this.saving = this.saving.then(() => addXp(character.id, amount)).catch(error => console.error('Could not save XP.', error));
    };
    this.run.onEscape = (items, moved, gold) => {
      this.saving = this.saving.then(() => saveRun(character.id, items, moved, gold)).catch(error => console.error('Could not save gear and gold.', items, gold, error));
    };
  }
  sendItems(client: Client) { if (this.run) client.send('items', this.run.items); }
  async onLeave(client: Client) {
    this.release(client);
    this.run = undefined;
    await this.saving; // so the main page then loads XP and gear that include this dungeon
  }
}

const port = Number(process.env.PORT) || 2567;
const server = defineServer({
  rooms: { arena: defineRoom(ArenaRoom), dungeon: defineRoom(DungeonRoom) },
  beforeListen: initializeDatabase,
  express: configureAuthRoutes,
});
server.onShutdown(closeDatabase);
await server.listen(port);
console.log(`Arena server ready on port ${port}`);
