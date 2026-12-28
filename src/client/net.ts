// Hides lag. Your own hero moves at once (prediction) and is corrected when the server answers.
// The opponent and monsters are drawn a moment in the past, so they move smoothly between updates.
// No drawing and no browser APIs, so test bots use this same class.
import { Client, type Room } from '@colyseus/sdk';
import type { Beetle } from '../shared/beetle.js';
import { brush, makeDungeon, type Biome, type Dungeon } from '../shared/dungeon.js';
import type { FightEvent, Snapshot } from '../shared/fight.js';
import type { RunItem, Slot } from '../shared/items.js';
import { RULES, TPS, stepPlayer, type Input, type Player } from '../shared/rules.js';

const DELAY = 6;                 // everyone else is drawn 6 ticks (100 ms) behind
const perMs = TPS / 1000;

// Holds messages back to fake a slow connection, always in order.
class Pipe {
  private q: { at: number; fn: () => void }[] = [];
  constructor(private wait: () => number) {}
  push(fn: () => void) {
    const now = performance.now();
    this.q.push({ at: Math.max(now + this.wait(), this.q.at(-1)?.at ?? 0), fn });
    this.flush();
  }
  private flush = () => {
    const now = performance.now();
    while (this.q.length && this.q[0].at <= now + 0.5) this.q.shift()!.fn();
    if (this.q.length) setTimeout(this.flush, this.q[0].at - now);
  };
}

export class NetGame {
  lag = 0;                       // fake round trip in ms
  jitter = 0;                    // extra random delay in ms, each way
  ping = 0;                      // measured round trip in ms
  corrections = { count: 0, worst: 0 };
  slot = -1;
  snap: Snapshot | null = null;
  me: Player | null = null;      // predicted
  dungeon: Dungeon | null = null; // null in the arena
  private cut = new Set<number>(); // bushes
  private thick: ReturnType<typeof brush> | undefined;
  onEvent: (e: FightEvent) => void = () => {};
  onItems: (items: RunItem[]) => void = () => {}; // everything you have in a dungeon, after pause(true) and equip()
  onClose: () => void = () => {};

  private room!: Room;
  private paused = false;
  private pending: { seq: number; input: Input }[] = [];
  private seq = 0;
  private acc = 0;
  private last = 0;
  private offset: number | null = null; // server tick minus our clock
  private buffer: { tick: number; p: Player | null; monsters: Beetle[] }[] = [];
  private nudge = { x: 0, y: 0 };       // fades corrections out instead of snapping
  private wait = () => this.lag / 2 + Math.random() * this.jitter;
  private up = new Pipe(this.wait);
  private down = new Pipe(this.wait);
  private timer?: ReturnType<typeof setInterval>;

  async connect(url: string, headers?: Record<string, string>, where: 'arena' | 'dungeon' = 'arena', biome: Biome = 'forest') {
    const client = new Client(url, headers ? { headers } : undefined);
    this.room = await (where === 'arena' ? client.joinOrCreate(where) : client.create(where, { biome }));
    this.room.onMessage('snap', (s: Snapshot) => this.down.push(() => this.receive(s)));
    this.room.onMessage('items', (items: RunItem[]) => this.down.push(() => this.onItems(items)));
    this.room.onMessage('pong', (t: number) => this.down.push(() => { this.ping = performance.now() - t; }));
    this.room.onLeave(() => { clearInterval(this.timer); this.onClose(); });
    this.timer = setInterval(() => this.send('ping', performance.now()), 500);
    this.last = performance.now();
  }
  // In a dungeon this asks for a new one.
  rematch() { this.send('rematch'); }
  // Dungeons only. No inputs are made while paused; the server holds any it already has, so both sides stay in step.
  pause(on: boolean) { this.paused = on; this.send('pause', on); }
  equip(id: string, slot: Slot | null) { this.send('equip', { id, slot }); }
  leave() { clearInterval(this.timer); return this.room.leave(); }
  private send(type: string, m?: unknown) { this.up.push(() => { if (this.room.connection.isOpen) this.room.send(type, m); }); }

  // Call once per drawn frame.
  update(read: () => Input) {
    const now = performance.now();
    this.acc = Math.min(this.acc + (now - this.last) * perMs, 10);
    this.last = now;
    while (this.acc >= 1) {
      this.acc--;
      this.nudge.x *= 0.85; this.nudge.y *= 0.85;
      if (!this.me || !this.snap || this.paused) continue;
      const input = read(), seq = ++this.seq;
      this.pending.push({ seq, input });
      if (this.pending.length > 120) this.pending.shift();
      if (stepPlayer(this.me, input, this.snap.phase === 'fight', this.dungeon?.map, this.thick)) this.onEvent({ type: 'swing', who: this.slot, tick: this.snap.tick });
      this.send('input', { seq, view: this.viewTick(), ...input });
    }
  }

  private viewTick() { return (this.offset ?? 0) + performance.now() * perMs - DELAY; }

  private receive(s: Snapshot) {
    this.slot = s.ids.indexOf(this.room.sessionId);
    const est = s.tick - performance.now() * perMs;
    this.offset = this.offset === null || Math.abs(est - this.offset) > 30 ? est : this.offset + (est - this.offset) * 0.05;
    const d = s.dungeon, moved = !!d && d.seed !== this.dungeon?.seed;
    if (moved) { this.dungeon = makeDungeon(d.seed, d.biome); this.buffer = []; this.thick = brush(this.dungeon, i => this.cut.has(i)); } // the same map the server made
    this.cut = new Set(d?.cut);
    this.buffer.push({ tick: s.tick, p: s.players[1 - this.slot] ?? null, monsters: d?.monsters ?? [] });
    if (this.buffer.length > 60) this.buffer.shift();

    const mine = s.players[this.slot];
    if (mine) {
      // Start from the server's truth, then replay the inputs it has not seen yet.
      this.pending = this.pending.filter(c => c.seq > s.ack[this.slot]);
      const p = { ...mine }, old = this.me, fresh = moved || this.snap?.phase !== s.phase;
      for (const c of this.pending) stepPlayer(p, c.input, s.phase === 'fight', this.dungeon?.map, this.thick);
      if (old && !fresh) {
        const dx = old.x - p.x, dy = old.y - p.y, d = Math.hypot(dx, dy);
        if (d > 0.01) {
          this.corrections.count++; this.corrections.worst = Math.max(this.corrections.worst, d);
          if (d < 40) { this.nudge.x += dx; this.nudge.y += dy; }
        }
      } else this.nudge.x = this.nudge.y = 0;
      this.me = p;
    }
    this.snap = s;
    // Your own swings already played when you pressed the button.
    for (const e of s.events) if (!(e.type === 'swing' && e.who === this.slot)) this.onEvent(e);
  }

  get mine() { return this.me && { ...this.me, x: this.me.x + this.nudge.x, y: this.me.y + this.nudge.y }; }

  get foe(): Player | null {
    if (!this.buffer.at(-1)?.p) return null;
    const { a, c, k } = this.around();
    if (!a.p || !c.p) return c.p ?? a.p;
    if (Math.hypot(c.p.x - a.p.x, c.p.y - a.p.y) > 30) return c.p; // new round: do not glide across the room
    return { ...a.p, x: a.p.x + (c.p.x - a.p.x) * k, y: a.p.y + (c.p.y - a.p.y) * k, swing: a.p.swing && a.p.swing + Math.floor(k * 2) };
  }

  get monsters(): Beetle[] {
    if (!this.buffer.length) return [];
    const { a, c, k } = this.around();
    return a.monsters.map((m, i) => ({ ...m, ...(m.rocks && { rocks: m.rocks.map(r => ({ ...r, t: r.t - k * (c.tick - a.tick) })) }), x: m.x + (c.monsters[i].x - m.x) * k, y: m.y + (c.monsters[i].y - m.y) * k }));
  }

  // The two updates on either side of the moment being drawn, and how far between them it is.
  private around() {
    const at = this.viewTick(), b = this.buffer;
    let i = b.length - 1;
    while (i > 0 && b[i].tick > at) i--;
    const a = b[i], c = b[Math.min(i + 1, b.length - 1)];
    return { a, c, k: c === a ? 0 : Math.max(0, Math.min(1, (at - a.tick) / (c.tick - a.tick))) };
  }
}
