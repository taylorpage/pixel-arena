import 'dotenv/config';
import { defineRoom, defineServer, ErrorCode, Room, ServerError, type Client } from 'colyseus';
import { accountFromCookie, configureAuthRoutes, isAllowedClientOrigin } from './auth.js';
import { saveFight } from './characters.js';
import { closeDatabase, initializeDatabase } from './database.js';
import { Fight } from '../shared/fight.js';
import { gearOf, loadoutOf, type Character } from '../shared/items.js';
import { TPS } from '../shared/rules.js';

// Which connection each character is playing on, so nobody can fight themselves.
// Held in memory: running several server processes would need this in the database or Redis.
const playing = new Map<string, string>(); // character id -> session id
const alreadyPlaying = () => new ServerError(409, 'This character is already in an arena.');

class ArenaRoom extends Room {
  maxClients = 2;
  maxMessagesPerSecond = 300;
  fight = new Fight();
  characters = new Map<string, string>(); // session id -> character id
  saving: Promise<void> = Promise.resolve();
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
  // Static, so it runs before a seat is reserved. Otherwise signed-out visitors could fill up rooms.
  static async onAuth(_token: string, _options: unknown, context: { headers: Headers }) {
    const account = isAllowedClientOrigin(context.headers.get('origin'))
      ? await accountFromCookie(context.headers.get('cookie')) : null;
    if (!account?.character) throw new ServerError(ErrorCode.AUTH_FAILED, 'Sign in and create a character to play.');
    if (playing.has(account.character.id)) throw alreadyPlaying();
    return account.character;
  }
  onJoin(client: Client, _options: unknown, character: Character) {
    // Checked again here, because two windows can pass onAuth at the same moment.
    if (playing.has(character.id)) throw alreadyPlaying();
    playing.set(character.id, client.sessionId);
    this.characters.set(client.sessionId, character.id);
    this.fight.join(client.sessionId, loadoutOf(character), character.name, gearOf(character.items));
  }
  async onLeave(client: Client) {
    // Also runs when onJoin refuses someone, so only release a character this connection holds.
    const id = (client.auth as Character).id;
    if (playing.get(id) === client.sessionId) playing.delete(id);
    this.fight.leave(client.sessionId);
    this.characters.delete(client.sessionId);
    await this.saving; // the connection closes after this, so the main page then loads a record that includes this fight
  }
  onDispose() { return this.saving; }
  onBeforeShutdown() {
    this.closing = true;
    super.onBeforeShutdown();
  }
}

const port = Number(process.env.PORT) || 2567;
const server = defineServer({
  rooms: { arena: defineRoom(ArenaRoom) },
  beforeListen: initializeDatabase,
  express: configureAuthRoutes,
});
server.onShutdown(closeDatabase);
await server.listen(port);
console.log(`Arena server ready on port ${port}`);
