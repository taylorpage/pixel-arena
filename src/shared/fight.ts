// A whole online fight, as the server sees it. No network code, so tests can run it directly.
import type { Gear } from './items.js';
import { IDLE, MAX_LEVEL, RULES, applyHit, reaches, spawn, stepPlayer, swinging, type Input, type Loadout, type Player } from './rules.js';

export type Cmd = Input & { seq: number; view: number }; // view: the tick at which this player saw the other one
export type Phase = 'wait' | 'count' | 'fight' | 'over';
export type FightEvent = { type: 'swing' | 'block' | 'break' | 'hurt' | 'start' | 'end'; who: number; tick: number; n?: number };
export type Snapshot = {
  tick: number; phase: Phase; t: number; winner: number; left: boolean;
  ids: (string | null)[]; names: (string | null)[]; gear: (Gear | null)[]; ready: boolean[]; ack: number[];
  players: (Player | null)[]; events: FightEvent[];
};
type Slot = {
  id: string; name: string; loadout: Loadout; gear: Gear; p: Player; ready: boolean;
  queue: Cmd[]; ack: number; lastSeq: number; starved: number; budget: number; view: number;
};

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const unit = (v: unknown) => Math.max(-1, Math.min(1, num(v)));

export class Fight {
  tick = 0; phase: Phase = 'wait'; t = 0; winner = -1; left = false;
  slots: (Slot | null)[] = [null, null];
  events: FightEvent[] = [];
  onEnd = (_fighters: string[], _winner: number) => {}; // ids by slot, and the winning slot or -1. Called once per fight
  private fighters: string[] = []; // kept apart from slots, because someone who quits is gone before the fight ends
  private trail: ({ x: number; y: number } | null)[][] = []; // where everyone was, for lag compensation

  join(id: string, want: Loadout, name: string, gear: Gear = {}): number {
    const i = this.slots.indexOf(null);
    if (i < 0) return -1;
    const loadout = { level: Math.max(1, Math.min(MAX_LEVEL, Math.round(num(want?.level)) || 1)), shield: want?.shield !== false, hp: num(want?.hp), atk: num(want?.atk), def: num(want?.def) };
    this.slots[i] = { id, name, loadout, gear, p: spawn(i, loadout), ready: false, queue: [], ack: 0, lastSeq: 0, starved: 0, budget: 0, view: 0 };
    if (this.slots.every(Boolean)) this.begin();
    return i;
  }

  leave(id: string) {
    const i = this.find(id);
    if (i < 0) return;
    this.slots[i] = null;
    const other = this.slots[1 - i];
    if (!other) { this.phase = 'wait'; return; }
    if (this.phase === 'count' || this.phase === 'fight') this.finish(1 - i); // quitting is a loss
    this.left = true; other.ready = false;
  }

  rematch(id: string) {
    const s = this.slots[this.find(id)];
    if (this.phase !== 'over' || !s) return;
    s.ready = true;
    if (this.slots.every(x => x?.ready)) this.begin();
  }

  // Everything in here came over the network, so nothing is trusted.
  input(id: string, m: any) {
    const s = this.slots[this.find(id)];
    if (!s || !m || !Number.isSafeInteger(m.seq) || m.seq <= s.lastSeq) return;
    s.lastSeq = m.seq;
    s.queue.push({ seq: m.seq, view: num(m.view), x: unit(m.x), y: unit(m.y), attack: m.attack === true, block: m.block === true });
    if (s.queue.length > 30) s.queue.shift();
  }

  step() {
    this.tick++;
    if (this.phase === 'count' && --this.t <= 0) { this.phase = 'fight'; this.emit('start', -1); }
    const live = this.phase === 'fight';
    const hits: number[] = [];

    this.slots.forEach((s, i) => {
      if (!s) return;
      // One input per tick, two when catching up after a hiccup. The budget stops speed hacks:
      // nobody gets more steps than time has passed.
      s.budget = Math.min(15, s.budget + 1);
      let n = s.queue.length > 4 ? 2 : 1;
      if (!s.queue.length) {
        // Wait briefly for late inputs, then carry on without them, so nobody can freeze time by going quiet.
        if (++s.starved <= 6) n = 0;
      } else s.starved = 0;
      while (n-- > 0 && s.budget >= 1) {
        s.budget--;
        const c = s.queue.shift();
        if (c) { s.ack = c.seq; s.view = c.view; }
        if (stepPlayer(s.p, c ?? IDLE, live)) this.emit('swing', i);
        const foe = this.slots[1 - i];
        if (live && foe && swinging(s.p) && !s.p.hit && !foe.p.safe && !hits.includes(i)) {
          const at = this.seen(1 - i, s.view) ?? foe.p;
          if (reaches(s.p, at.x, at.y)) { s.p.hit = true; hits.push(i); }
        }
      }
    });

    // Hits land together, so going first in the list is no advantage.
    for (const i of hits) {
      const r = applyHit(this.slots[i]!.p, this.slots[1 - i]!.p);
      this.emit(r.type, 1 - i, r.n);
    }
    if (live) {
      const dead = this.slots.map(s => !!s && s.p.hp <= 0);
      if (dead[0] || dead[1]) this.finish(dead[0] && dead[1] ? -1 : dead[0] ? 1 : 0);
    }
    this.trail.push(this.slots.map(s => s && { x: s.p.x, y: s.p.y }));
    if (this.trail.length > RULES.maxRewind + 1) this.trail.shift();
  }

  snapshot(): Snapshot {
    const s = {
      tick: this.tick, phase: this.phase, t: this.t, winner: this.winner, left: this.left,
      ids: this.slots.map(x => x?.id ?? null), names: this.slots.map(x => x?.name ?? null),
      gear: this.slots.map(x => x?.gear ?? null), // only for drawing; its bonuses are already in the players' stats
      ready: this.slots.map(x => !!x?.ready),
      ack: this.slots.map(x => x?.ack ?? 0), players: this.slots.map(x => (x ? { ...x.p } : null)), events: this.events,
    };
    this.events = [];
    return s;
  }

  // Where the attacker saw this player when they swung, never further back than maxRewind.
  private seen(i: number, view: number) {
    const back = Math.max(1, Math.min(this.trail.length, this.tick - Math.round(view)));
    return this.trail[this.trail.length - back]?.[i];
  }
  private find(id: string) { return this.slots.findIndex(s => s?.id === id); }
  private emit(type: FightEvent['type'], who: number, n?: number) { this.events.push({ type, who, tick: this.tick, n }); }
  private begin() {
    this.phase = 'count'; this.t = RULES.countdown; this.winner = -1; this.left = false; this.trail = [];
    this.fighters = this.slots.map(s => s!.id);
    this.slots.forEach((s, i) => { s!.p = spawn(i, s!.loadout); s!.ready = false; });
  }
  private finish(winner: number) { this.phase = 'over'; this.winner = winner; this.emit('end', winner); this.onEnd(this.fighters, winner); }
}
