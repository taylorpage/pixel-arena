import { defineRoom, defineServer, Room, type Client } from 'colyseus';
import { Fight } from '../shared/fight.js';
import { TPS } from '../shared/rules.js';

class ArenaRoom extends Room {
  maxClients = 2;
  maxMessagesPerSecond = 300;
  fight = new Fight();

  messages = {
    input: (client: Client, m: unknown) => this.fight.input(client.sessionId, m),
    rematch: (client: Client) => this.fight.rematch(client.sessionId),
    ping: (client: Client, m: unknown) => client.send('pong', m),
  };

  onCreate() {
    this.setFixedTimestep(() => {
      this.fight.step();
      if (this.fight.tick % 2 === 0) this.broadcast('snap', this.fight.snapshot()); // 30 a second
    }, TPS);
  }
  onJoin(client: Client, options: unknown) { this.fight.join(client.sessionId, options); }
  onLeave(client: Client) { this.fight.leave(client.sessionId); }
}

const port = Number(process.env.PORT) || 2567;
const server = defineServer({ rooms: { arena: defineRoom(ArenaRoom) } });
await server.listen(port);
console.log(`Arena server ready on port ${port}`);
