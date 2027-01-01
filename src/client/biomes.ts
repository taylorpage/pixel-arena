// The kinds of forest, and which part of a dungeon looks like which. Looks only: they change nothing about how a dungeon plays.
import type { Dungeon } from '../shared/dungeon.js';
import { hash, hills } from './noise.js';

const rgb = (color: string) => [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));

// grass, dirt: the ground, from dark to light. pines: which of PINES in forest.ts grow there. bushes: along the edges. shrubs: the plants to cut,
// which must be brighter than the ground. tuft: blades of grass, light and dark. litter: which small things lie around, see litter() in forest.ts.
// swamp: has shallow pools, which do not slow anyone. stands: what is in the way instead of only stumps and boulders. fewer: the share of trees that one of these replaces. lies: remains on the ground. Their art is in scenery.ts.
export const BIOMES = [
  { // the pine forest, which also leads up to the castle
    grass: ['#2f5b40', '#356644', '#3d7048', '#487c4c'].map(rgb), dirt: ['#4c4a33', '#57523a', '#655d42'].map(rgb), pines: [0, 1, 2, 3, 4, 5],
    bushes: ['#356a42', '#2f6249', '#47703c', '#2c5a50'], shrubs: ['#55a045', '#419352', '#74a03f'], tuft: ['#86c060', '#356848'],
    flowers: ['#f6e9dc', '#f8e26a', '#c9a8f2', '#ff9ab0'], litter: [0, 1, 2, 3, 4], swamp: false,
    fewer: 0.05, stands: ['stump', 'boulder', 'moss-rock', 'rocks', 'rocks'], lies: ['camp', 'camp', 'bones', 'skeleton'],
  },
  { // a mossy swamp: yellow-green moss on dark, wet soil, with pools, ferns and mushrooms under old trees
    grass: ['#3a5a30', '#436533', '#4e7138', '#5c803f'].map(rgb), dirt: ['#37352a', '#403d2f', '#4c4837'].map(rgb), pines: [6, 7, 8, 9],
    bushes: ['#4f7434', '#416a38', '#5d7a36', '#3d6340'], shrubs: ['#86b848', '#6cae4a', '#9dbb4a'], tuft: ['#a9cc5c', '#45662f'],
    flowers: ['#f6e9dc', '#f6e9dc', '#f8e26a', '#f8e26a'], litter: [0, 0, 1, 4, 4], swamp: true,
    fewer: 0.05, stands: ['moss-rock', 'moss-rock', 'giant-toadstool', 'giant-toadstool', 'stump'], lies: ['bones', 'skeleton'],
  },
  { // a cold wood where the dead were buried: blue-green spruces on slate, and graves
    grass: ['#365550', '#3d5f59', '#476a62', '#55786e'].map(rgb), dirt: ['#454b52', '#50575f', '#5f676f'].map(rgb), pines: [10, 11, 12, 13],
    bushes: ['#33645f', '#2f5b5c', '#446f69', '#30555a'], shrubs: ['#55a394', '#4897a0', '#6fae9a'], tuft: ['#86bdb4', '#2f5c66'],
    flowers: ['#e8f0fa', '#a9c4f5', '#c9a8f2', '#e8f0fa'], litter: [2, 2, 3, 0, 2], swamp: false,
    fewer: 0.24, stands: ['headstone', 'headstone', 'cross', 'broken-headstone', 'boulder'], lies: ['bones', 'bones', 'skeleton'],
  },
  { // larches, the conifers that turn gold, over dry grass, where a battle was fought long ago
    grass: ['#56582f', '#636335', '#716e3b', '#827c44'].map(rgb), dirt: ['#57432f', '#634d36', '#735b40'].map(rgb), pines: [14, 15, 16, 17],
    bushes: ['#6c6a34', '#5c6338', '#85692f', '#50603c'], shrubs: ['#b5a845', '#9aa647', '#c49a42'], tuft: ['#c4b25a', '#565a30'],
    flowers: ['#f8e26a', '#f6e9dc', '#f0a860', '#f8e26a'], litter: [3, 3, 4, 2, 4], swamp: false,
    fewer: 0.1, stands: ['cairn', 'cairn', 'menhir', 'menhir', 'stump'], lies: ['ribs', 'arrows', 'arrows', 'wheel', 'skeleton'],
  },
];

const BAND = 7, BEND = 12; // in tiles: how wide the change from one to the next is, and how far the line between them wanders

// Splits a forest into one part for each biome. weights: how much of each biome there is at a corner between tiles; they add up to 1.
// at: the one biome that something standing on a tile belongs to. Where two meet, they mingle.
export function sections({ seed, rooms, last, court }: Pick<Dungeon, 'seed' | 'rooms' | 'last' | 'court'>) {
  const middle = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const places = rooms.map(middle), heads = [middle(last)];
  while (heads.length < BIOMES.length) { // the room farthest from all parts so far starts the next one
    const away = (p: { x: number; y: number }) => Math.min(...heads.map(h => apart(h, p)));
    heads.push(places.reduce((far, p) => (away(p) > away(far) ? p : far)));
  }
  const others = BIOMES.map((_, k) => k).slice(1).sort((a, b) => hash(seed, a, 200) - hash(seed, b, 200)), kinds = [0, ...others];
  // Whole rooms belong to a part, so that it changes on the way from one room to the next.
  const all = places.map(p => ({ ...p, kind: kinds[heads.reduce((best, h, k) => (apart(h, p) < apart(heads[best], p) ? k : best), 0)] }));
  if (court) for (let y = court.y - 4; y < court.y + court.h; y += 6) all.push({ x: court.x + court.w / 2, y, kind: 0 });

  const known = new Map<number, number[]>();
  const weights = (i: number, j: number) => {
    const key = j * 1000 + i, old = known.get(key);
    if (old) return old;
    const p = { x: i + (hills(i, j, 11, 201) - 0.5) * BEND, y: j + (hills(i, j, 11, 202) - 0.5) * BEND };
    const far = BIOMES.map((_, kind) => Math.min(...all.filter(a => a.kind === kind).map(a => apart(a, p)))), least = Math.min(...far);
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
