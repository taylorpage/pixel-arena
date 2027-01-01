// Which part of a forest is which biome, and what stands in the way there. The server needs this too, because skeletons rise from the graves.
// The colors and everything else you only see are in client/biomes.ts, in the same order.
import type { Dungeon } from './dungeon.js';
import { hash, hills } from './noise.js';

// things: what the stumps and boulders of the map are. Their art is in client/scenery.ts. fewer: the share of trees that one of these replaces.
export const STANDS = [
  { fewer: 0.05, things: ['stump', 'boulder', 'moss-rock', 'rocks', 'rocks'] }, // the pine forest, which also leads up to the castle
  { fewer: 0.05, things: ['moss-rock', 'moss-rock', 'giant-toadstool', 'giant-toadstool', 'stump'] }, // the mossy swamp
  { fewer: 0.24, things: ['headstone', 'headstone', 'cross', 'broken-headstone', 'boulder'] }, // the cold wood, with its graves
  { fewer: 0.1, things: ['cairn', 'cairn', 'menhir', 'menhir', 'stump'] }, // the larches, on an old battlefield
];
export const COLD = 2; // the place of the cold wood in these lists
const GRAVES = ['headstone', 'cross', 'broken-headstone'];

const BAND = 7, BEND = 12; // in tiles: how wide the change from one to the next is, and how far the line between them wanders

// Splits a forest into one part for each biome. weights: how much of each biome there is at a corner between tiles; they add up to 1.
// at: the one biome that something standing on a tile belongs to. Where two meet, they mingle.
export function sections({ seed, rooms, last, court }: Pick<Dungeon, 'seed' | 'rooms' | 'last' | 'court'>) {
  const middle = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const places = rooms.map(middle), heads = [middle(last)];
  while (heads.length < STANDS.length) { // the room farthest from all parts so far starts the next one
    const away = (p: { x: number; y: number }) => Math.min(...heads.map(h => apart(h, p)));
    heads.push(places.reduce((far, p) => (away(p) > away(far) ? p : far)));
  }
  const others = STANDS.map((_, k) => k).slice(1).sort((a, b) => hash(seed, a, 200) - hash(seed, b, 200)), kinds = [0, ...others];
  // Whole rooms belong to a part, so that it changes on the way from one room to the next.
  const all = places.map(p => ({ ...p, kind: kinds[heads.reduce((best, h, k) => (apart(h, p) < apart(heads[best], p) ? k : best), 0)] }));
  if (court) for (let y = court.y - 4; y < court.y + court.h; y += 6) all.push({ x: court.x + court.w / 2, y, kind: 0 });

  const known = new Map<number, number[]>();
  const weights = (i: number, j: number) => {
    const key = j * 1000 + i, old = known.get(key);
    if (old) return old;
    const p = { x: i + (hills(i, j, 11, 201) - 0.5) * BEND, y: j + (hills(i, j, 11, 202) - 0.5) * BEND };
    const far = STANDS.map((_, kind) => Math.min(...all.filter(a => a.kind === kind).map(a => apart(a, p)))), least = Math.min(...far);
    const raw = far.map(d => Math.max(0, 1 - (d - least) / BAND)), sum = raw.reduce((a, b) => a + b), found = raw.map(w => w / sum);
    known.set(key, found);
    return found;
  };
  const at = (i: number, j: number) => {
    let roll = hash(i, j, 203);
    const k = weights(i, j).findIndex(w => (roll -= w) < 0);
    return Math.max(0, k);
  };
  const inCourt = (i: number, j: number) => !!court && i >= court.x && i < court.x + court.w && j >= court.y && j < court.y + court.h;
  return { weights, at, inCourt };
}
export type Sections = ReturnType<typeof sections>;

// Which thing stands on a tile, if one does. Some stand where the map has a tree, which blocks the same tile.
export function thingOn(map: readonly string[], { at }: Sections, i: number, j: number) {
  const ch = map[j]?.[i];
  if (ch !== 'o' && ch !== 't') return '';
  const { things, fewer } = STANDS[at(i, j)];
  return ch === 'o' || hash(i, j, 319) < fewer ? things[Math.floor(hash(i, j, 80) * things.length)] : '';
}
// Is there a burial mound on this tile? One lies in front of every grave that has space for it.
export const mounded = (map: readonly string[], parts: Sections, i: number, j: number) => map[j]?.[i] === '.' && GRAVES.includes(thingOn(map, parts, i, j - 1));
// All of them, as tiles.
export function mounds(d: Dungeon) {
  const parts = sections(d);
  return d.map.flatMap((row, y) => [...row].flatMap((_, x) => (mounded(d.map, parts, x, y) ? [{ x, y }] : [])));
}
