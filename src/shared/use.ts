// Using the item in the usable slot. The server runs this for each input, in the arena and in dungeons.
// The browser does not predict it, so health only ever changes when the server says so.
import { itemKind } from './items.js';
import type { Input, Player } from './rules.js';

// court: where a courtyard crystal takes you, if it can.
// Returns what the player got out of it (health, or 1 for being taken there), 0 if there was nothing to gain and the item was kept ready, or null if nothing was used.
export function useItem(p: Player, input: Input, live = true, court?: { x: number; y: number } | null): number | null {
  if (p.cool) p.cool--;
  const pressed = !!input.use && !p.useHeld, use = itemKind(p.item)?.use;
  p.useHeld = !!input.use; // holding the button does not repeat it
  if (!live || !pressed || !use || p.cool || p.stagger || p.hp <= 0) return null;
  if (use.court) {
    if (!court) return 0;
    Object.assign(p, { ...court, vx: 0, vy: 0, face: 'up' }); p.cool = use.wait;
    return 1;
  }
  const n = Math.min(p.max - p.hp, Math.round(p.max * (use.heal ?? 0)));
  if (n > 0) { p.hp += n; p.cool = use.wait; }
  return n;
}
