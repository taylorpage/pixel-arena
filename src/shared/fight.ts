// A whole online fight, as the server sees it. No network code, so tests can run it directly.
import type { Beetle } from './beetle.js';
import { Controls } from './controls.js';
import type { Gear, GearRarity, Rarity } from './items.js';
import { useItem } from './use.js';
import { MAX_LEVEL, RULES, applyHit, reaches, spawn, stepPlayer, swinging, type Loadout, type Player } from './rules.js';

export type Phase = 'wait' | 'count' | 'fight' | 'over';
// The second row happens to monsters only. Those have a place instead of a player, so who is -1.
export type FightEvent = {
  type: 'rise' | 'swing' | 'block' | 'break' | 'hurt' | 'start' | 'end'
    | 'hit' | 'crack' | 'ready' | 'charge' | 'wall' | 'dead' | 'heal' | 'chest' | 'level' | 'loot' | 'crit' | 'revive' | 'slam' | 'cut' | 'coin' | 'key' | 'locked' | 'use'; // use: a usable item, with n as what it gave
  who: number; tick: number; n?: number; x?: number; y?: number; item?: string; rarity?: Rarity;
};
export type Drop = { x: number; y: number; kind: 'heart' | 'coin' | 'key' }; // on the ground, until the player walks over it
export type Snapshot = {
  tick: number; phase: Phase; t: number; winner: number; left: boolean;
  ids: (string | null)[]; names: (string | null)[]; gear: (Gear | null)[]; rarity: (GearRarity | null)[]; ready: boolean[]; ack: number[];
  players: (Player | null)[]; events: FightEvent[];
  dungeon?: { seed: number; castle: boolean; monsters: Beetle[]; opened: boolean[]; cut: number[]; drops: Drop[]; loot: string[]; gold: number; key: boolean; xp: number; total: number; level: number }; // castle: false while in the forest before it. cut: which bushes. key: the one to the castle's door. xp and gold: earned here. See run.ts
};
type Slot = {
  id: string; name: string; loadout: Loadout; gear: Gear; rarity: GearRarity; p: Player; ready: boolean; controls: Controls;
};

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export class Fight {
  tick = 0; phase: Phase = 'wait'; t = 0; winner = -1; left = false;
  slots: (Slot | null)[] = [null, null];
  events: FightEvent[] = [];
  onEnd = (_fighters: string[], _winner: number) => {}; // ids by slot, and the winning slot or -1. Called once per fight
  private fighters: string[] = []; // kept apart from slots, because someone who quits is gone before the fight ends
  private trail: ({ x: number; y: number } | null)[][] = []; // where everyone was, for lag compensation

  join(id: string, want: Loadout, name: string, gear: Gear = {}, rarity: GearRarity = {}): number {
    const i = this.slots.indexOf(null);
    if (i < 0) return -1;
    // Leaves out speed, endless health and walking through walls, which work in dungeons only: a fight against them could never be won.
    const loadout = { level: Math.max(1, Math.min(MAX_LEVEL, Math.round(num(want?.level)) || 1)), shield: want?.shield !== false, hp: num(want?.hp), atk: num(want?.atk), def: num(want?.def), item: want?.item };
    this.slots[i] = { id, name, loadout, gear, rarity, p: spawn(i, loadout), ready: false, controls: new Controls() };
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

  input(id: string, m: unknown) { this.slots[this.find(id)]?.controls.receive(m); }

  step() {
    this.tick++;
    if (this.phase === 'count' && --this.t <= 0) { this.phase = 'fight'; this.emit('start', -1); }
    const live = this.phase === 'fight';
    const hits: number[] = [];

    this.slots.forEach((s, i) => {
      if (!s) return;
      for (const input of s.controls.take()) {
        if (stepPlayer(s.p, input, live)) this.emit('swing', i);
        const used = useItem(s.p, input, live);
        if (used !== null) this.emit('use', i, used);
        const foe = this.slots[1 - i];
        if (live && foe && swinging(s.p) && !s.p.hit && !foe.p.safe && !hits.includes(i)) {
          const at = this.seen(1 - i, s.controls.view) ?? foe.p;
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
      gear: this.slots.map(x => x?.gear ?? null), rarity: this.slots.map(x => x?.rarity ?? null), // only for drawing; the bonuses are already in the players' stats
      ready: this.slots.map(x => !!x?.ready),
      ack: this.slots.map(x => x?.controls.ack ?? 0), players: this.slots.map(x => (x ? { ...x.p } : null)), events: this.events,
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
