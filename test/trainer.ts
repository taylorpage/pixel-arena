// A bot that hunts beetles: it blocks their charges, strikes while they are stunned, then takes the stairs.
import type { Beetle } from '../src/shared/beetle.js';
import type { Dungeon } from '../src/shared/dungeon.js';
import { DIRS, IDLE, T, faceOf, sees, type Input, type Player } from '../src/shared/rules.js';

export function trainer(blocks = true) {
  let tick = 0, target = -1, detour = 0, was = { x: 0, y: 0 }, map: string[] | null = null, route: Map<string, string> | null = null, goal = '';
  const tile = (p: { x: number; y: number }) => `${Math.floor(p.x / T)},${Math.floor(p.y / T)}`;

  // The next step on the shortest way to a place, keeping clear of the walls.
  function toward(d: Dungeon, me: Player, to: { x: number; y: number }): Input {
    if (map !== d.map || goal !== tile(to)) {
      map = d.map; goal = tile(to); route = new Map([[goal, goal]]);
      for (const key of route.keys()) {
        const [x, y] = key.split(',').map(Number);
        for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          if (d.map[b]?.[a] === '.' && !route.has(`${a},${b}`)) route.set(`${a},${b}`, key);
        }
      }
    }
    // On a sloped tile, which is not part of the way, it heads for the nearest one that is.
    const near = [-1, 0, 1].flatMap(j => [-1, 0, 1].map(i => ({ x: (Math.floor(me.x / T) + i + 0.5) * T, y: (Math.floor(me.y / T) + j + 0.5) * T })))
      .filter(p => route!.has(tile(p))).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    const next = route!.get(tile(me)) ?? (near ? tile(near) : goal);
    const at = next === goal ? to : { x: (+next.split(',')[0] + 0.5) * T, y: (+next.split(',')[1] + 0.5) * T };
    return { ...IDLE, x: Math.max(-1, Math.min(1, (at.x - me.x) / 2)), y: Math.max(-1, Math.min(1, (at.y - me.y) / 2)) };
  }

  return (d: Dungeon, me: Player, monsters: Beetle[]): Input => {
    tick++;
    // It keeps going for the same beetle until it meets another, or it could dither for ever between two that are equally far.
    const away = (i: number) => Math.hypot(monsters[i].x - me.x, monsters[i].y - me.y);
    const alive = monsters.map((_, i) => i).filter(i => monsters[i].hp > 0).sort((a, b) => away(a) - away(b));
    target = alive.find(i => away(i) <= 100 && sees(d.map, me, monsters[i])) ?? alive.find(i => i === target) ?? alive[0] ?? -1;
    const near = monsters[target];
    if (!near) return toward(d, me, d.exit);
    const x = near.x - me.x, y = near.y - me.y, far = Math.hypot(x, y), face = faceOf(x, y), [dx, dy] = DIRS[face];
    // Caught on a corner while it wants to walk: for a while it takes the way that keeps clear of the walls.
    if (tick % 60 === 0) { if (far > 24 && Math.hypot(me.x - was.x, me.y - was.y) < 3) detour = 90; was = { x: me.x, y: me.y }; }
    if (detour > 0) { detour--; return toward(d, me, near); }
    if (far > 100 || !sees(d.map, me, near)) return toward(d, me, near);
    const rock = monsters.flatMap(m => m.rocks ?? []).find(r => Math.hypot(me.x - r.tx, me.y - r.ty) < 32); // a boulder comes down here
    if (blocks && rock) { const a = me.x - rock.tx, b = me.y - rock.ty, n = Math.hypot(a, b); return { ...IDLE, x: n < 1 ? 1 : a / n, y: n < 1 ? 0 : b / n }; }
    if (blocks && (near.mode === 'ready' || near.mode === 'charge' || near.mode === 'slam')) {
      return me.face === face ? { ...IDLE, block: near.mode === 'charge' || near.t < 12 } : { ...IDLE, x: dx, y: dy };
    }
    if (far > 20 || me.face !== face) return { ...IDLE, x: x / far, y: y / far, ...(far <= 20 && { x: dx, y: dy }) };
    return { ...IDLE, attack: tick % 6 < 3 };
  };
}
