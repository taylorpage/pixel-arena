// One player's inputs as they arrive over the network. Fights and dungeons both use this.
import { IDLE, type Input } from './rules.js';

type Cmd = Input & { seq: number; view: number }; // view: the tick at which this player saw everyone else
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const unit = (v: unknown) => Math.max(-1, Math.min(1, num(v)));

export class Controls {
  ack = 0; view = 0; // from the last input used
  private queue: Cmd[] = [];
  private lastSeq = 0; private starved = 0; private budget = 0;

  // Everything in here came over the network, so nothing is trusted.
  receive(m: any) {
    if (!m || !Number.isSafeInteger(m.seq) || m.seq <= this.lastSeq) return;
    this.lastSeq = m.seq;
    this.queue.push({ seq: m.seq, view: num(m.view), x: unit(m.x), y: unit(m.y), attack: m.attack === true, block: m.block === true, spin: m.spin === true, use: m.use === true });
    if (this.queue.length > 30) this.queue.shift();
  }

  // The inputs to run this tick: one, or two when catching up after a hiccup. The budget stops speed hacks:
  // nobody gets more steps than time has passed.
  *take(): Generator<Input> {
    this.budget = Math.min(15, this.budget + 1);
    let n = this.queue.length > 4 ? 2 : 1;
    if (!this.queue.length) {
      // Wait briefly for late inputs, then carry on without them, so nobody can freeze time by going quiet.
      if (++this.starved <= 6) n = 0;
    } else this.starved = 0;
    while (n-- > 0 && this.budget >= 1) {
      this.budget--;
      const c = this.queue.shift();
      if (c) { this.ack = c.seq; this.view = c.view; }
      yield c ?? IDLE;
    }
  }
}
