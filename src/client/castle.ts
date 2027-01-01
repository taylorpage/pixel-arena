// The castle: its gate at the end of the forest, and how it looks inside. Drawn from the map alone, like the forest.
import type { Dungeon } from '../shared/dungeon.js';
import { T } from '../shared/rules.js';
import { DETAIL, canvas, pen, shade } from './art.js';
import { CREEPER, DEEP, DIRT, GRASS, PIECE, TREE, TRUNK, growth, hash, hills, leaves, masonry, moss, vine } from './forest.js';

const TILE = T * DETAIL, STONE = '#8d8a98', DARK = '#15101f', RED = '#a8323e', GOLD = '#e0b84a';
type Picture = HTMLCanvasElement;
type Pen = ReturnType<typeof pen>['R'];

// A hanging banner with a crown on it.
function banner(R: Pen, x: number, y: number, h: number) {
  R('#5a3b2c', x - 2, y - 2, 20, 2); R(RED, x, y, 16, h); R(shade(RED, 0.18), x, y, 3, h); R(shade(RED, -0.3), x + 13, y, 3, h);
  for (let k = 0; k < 8; k++) R(RED, x + k, y + h, 1, 8 - k), R(shade(RED, -0.3), x + 15 - k, y + h, 1, 8 - k); // two points
  const cy = y + Math.floor(h / 2) - 4;
  R(GOLD, x + 4, cy + 4, 8, 4); for (const k of [4, 7, 10]) R(GOLD, x + k, cy, 2, 5); R('#fff0b0', x + 4, cy + 4, 8, 1);
}
// What is left of one: faded, and torn off at the bottom.
function rag(R: Pen, x: number, y: number, h: number, n: number) {
  const red = '#7f3440';
  R('#5a3b2c', x - 2, y - 2, 20, 2);
  for (let k = 0; k < 16; k++) { const long = Math.floor(h * (0.45 + hash(k >> 1, n, 131) * 0.35 + (k / 16) * (n % 2 ? 0.3 : 0) + (1 - k / 16) * (n % 2 ? 0 : 0.3))); R(shade(red, k < 3 ? 0.16 : k > 12 ? -0.3 : 0), x + k, y, 1, long); }
  R('#a08a4e', x + 5, y + 9, 6, 3); R('#a08a4e', x + 4, y + 6, 2, 4); R('#a08a4e', x + 10, y + 6, 2, 4);
  R('#3b3348', x + 11, y + 3, 2, 4); R('#3b3348', x + 3, y + 13, 2, 3); // holes
}
// A root that winds away from a point, thinner toward its end.
function root(R: Pen, x: number, y: number, way: number, long: number, n: number) {
  for (let k = 0; k < long; k++) {
    way += (hash(k >> 2, Math.floor(n), 132) - 0.5) * 0.3; x += Math.cos(way); y += Math.sin(way);
    const w = Math.max(1, Math.round(4 * (1 - k / long))), a = Math.round(x), b = Math.round(y);
    R('#3a2a28', a, b + 1, w + 1, w); R('#6b4c3a', a, b, w, w); R('#8a664a', a, b, 1, 1);
  }
}
function window(R: Pen, cx: number, y: number, dark = false) { // dark: nobody is in, and the glass is broken
  const glass = dark ? '#1d1830' : '#ffc766';
  [2, 4, 6, 8, 10].forEach((n, i) => R(shade(STONE, 0.3), cx - n / 2 - 2, y + i - 2, n + 4));
  R(shade(STONE, 0.3), cx - 7, y + 3, 14, 17); R(shade(STONE, -0.35), cx - 8, y + 20, 16, 3);
  [2, 4, 6, 8, 10].forEach((n, i) => R(glass, cx - n / 2, y + i, n)); R(glass, cx - 5, y + 5, 10, 15); R(dark ? '#3a3552' : '#ffe7a8', cx - 4, y + 9, 3, 8);
  R('#5a3b2c', cx - 1, y, 2, dark ? 13 : 20); R('#5a3b2c', cx - 5, y + 10, dark ? 6 : 10, 2);
}
function torch(R: Pen, cx: number, y: number) { // the flame moves, so main.ts draws it
  R('#3a2a2a', cx - 3, y + 8, 6, 3); R('#7a5038', cx - 2, y + 10, 4, 12); R('#4a3030', cx + 1, y + 10, 1, 12);
}

// The front of the castle. Its lowest row stands on the edge of the floor, and the way in is in the middle.
const GATE = { w: 320, h: 180 };
export const GATE_FLAMES = [-22, 22].map(x => ({ x, y: -32 })); // from the middle of its lowest row, in world pixels
// shut: a heavy door with a lock fills the arch, until you come with the key.
export function gate(shut: boolean) {
  const { R, M, finish } = pen(GATE.w, GATE.h), base = GATE.h - 2, mid = GATE.w / 2;
  // Battlements, as old as the walls inside: some have fallen, all are chipped, and one tower has lost a corner.
  const battlements = (h: number, n: number) => (x: number) => {
    const tooth = Math.floor(x / 10), chip = Math.floor(hash(x >> 2, n, 190) * 3), corner = n === 93 ? Math.max(0, Math.floor((x - GATE.w + 30) / 6)) * 5 : 0;
    return (tooth % 2 && hash(tooth, n, 191) > 0.3 ? h : h - 9) - chip - corner;
  };
  const ledge = (x: number, y: number, w: number) => { // a band of stone, broken here and there
    for (let a = 0; a < w; a += 6) if (hash(x + a, y, 192) > 0.14) { const n = Math.min(6, w - a); R(shade(STONE, 0.3), x + a, y, n, 3); R(shade(STONE, -0.45), x + a, y + 3, n, 3); }
  };
  const gap = (x: number, y: number, w: number) => { R('#2a2236', x, y, w, 8); R('#1b1526', x, y, w, 3); }; // where stones fell out
  const crack = (x: number, y: number, n: number, long: number) => { for (let k = 0; k < long; k++) { R(shade(STONE, -0.6), x, y + k * 3, 1, 3); if (k % 3 === 0) R(shade(STONE, -0.6), x + 1, y + k * 3, 1, 2); x += hash(k, n, 193) < 0.5 ? -1 : 1; } };
  masonry(R, 34, GATE.w - 68, base, battlements(104, 90), 90, 4); // the wall
  masonry(R, mid - 52, 104, base, battlements(138, 91), 91, 4); // the gatehouse
  for (const [x, n] of [[2, 92], [GATE.w - 66, 93]]) { // round towers, darker to the right
    masonry(R, x, 64, base, battlements(166, n), 92, 4);
    ledge(x - 1, base - 131, 66);
    window(R, x + 32, base - 112, true);
    rag(R, x + 24, base - 80, 46, n);
  }
  ledge(mid - 54, base - 115, 108);
  window(R, mid, base - 106);
  gap(50, base - 53, 14); gap(88, base - 71, 15); gap(218, base - 35, 15); gap(272, base - 143, 14); gap(232, base - 80, 8);
  crack(20, base - 126, 1, 15); crack(206, base - 98, 2, 12); crack(264, base - 76, 3, 13);
  // The arch, with a portcullis pulled up into it.
  for (let x = -29; x < 29; x++) { const up = 50 + Math.floor(Math.sqrt(29 * 29 - (x + 0.5) ** 2) * 0.85); R(shade(STONE, hash(Math.floor((x + 29) / 7), 3) * 0.3 + 0.12), mid + x, base - up, 1, up + 1); }
  for (let x = -22; x < 22; x++) {
    const up = 50 + Math.floor(Math.sqrt(22 * 22 - (x + 0.5) ** 2) * 0.85);
    R(DARK, mid + x, base - up, 1, up + 1);
    if ((x + 22) % 8 < 2) { R('#6b6878', mid + x, base - up, 1, up - 44); R('#a7a4b4', mid + x, base - 46, 1, 3); }
  }
  R('#6b6878', mid - 21, base - 54, 42, 2);
  for (let k = 0; k < 7; k++) R(['#2a1c2c', '#35232f', '#432c33', '#553838', '#6b473d', '#835a44', '#9c6f4c'][k], mid - 22, base - 20 + k * 3, 44, 3); // light on the floor inside
  if (shut) {
    const wood = '#7a4f34', lit = '#3f3a4c';
    for (let x = -22; x < 22; x++) {
      const up = 50 + Math.floor(Math.sqrt(22 * 22 - (x + 0.5) ** 2) * 0.85), at = x + 22, plank = Math.floor(at / 7);
      R(at % 7 === 6 || x === -1 || x === 0 ? shade(wood, -0.55) : shade(wood, hash(plank, 7, 140) * 0.25 - 0.15 + (at % 7 ? 0 : 0.15)), mid + x, base - up, 1, up + 1);
    }
    for (const y of [-56, -34, -12]) { R(lit, mid - 22, base + y, 44, 6); R(shade(lit, 0.35), mid - 22, base + y, 44, 1); for (let x = -19; x < 20; x += 6) R('#a7a4b4', mid + x, base + y + 2, 2, 2); } // iron bands
    R('#3b2a1c', mid - 8, base - 31, 16, 17); R(GOLD, mid - 7, base - 30, 14, 15); R('#fff0b0', mid - 7, base - 30, 14, 2); R(shade(GOLD, -0.35), mid + 4, base - 28, 3, 13); R(DARK, mid - 2, base - 26, 4, 4); R(DARK, mid - 1, base - 23, 2, 5); // the lock
  }
  for (const side of [-1, 1]) torch(R, mid + side * 44, base - 62);
  M(shade(STONE, -0.2), 2, base - 6, 62, 7); M(shade(STONE, 0.25), 2, base - 7, 62, 1); // the towers' feet
  moss(R, mid - 52, 104, base, battlements(138, 91), 91); moss(R, 2, 64, base, battlements(166, 92), 92); moss(R, GATE.w - 66, 64, base, battlements(166, 93), 93);
  for (const [a, b] of [[67, 107], [213, 253]]) moss(R, a, b - a, base, battlements(104, 90), 90); // only where the wall is not behind something
  for (const [x, y, way, long, n] of [[303, 146, 1.6, 80, 174], [303, 146, 1.9, 40, 12], [92, 100, 1.7, 74, 92], [90, 100, 1.3, 46, 90]]) root(R, x, base - y, way, long, n); // roots that have come over the top
  for (const [x, y, n] of [[8, 92, 70], [15, 92, 40], [58, 124, 46], [98, 92, 34], [122, 128, 38], [200, 126, 30], [232, 92, 48], [240, 92, 72], [262, 140, 52], [312, 92, 56]]) vine(R, x, base - y, n, x);
  for (const [x, y, w] of [[70, 6, 12], [80, 4, 8], [75, 10, 9], [236, 5, 11], [246, 4, 8]]) { R(shade(STONE, 0.05), x, base - y, w, y); R(shade(STONE, 0.4), x, base - y, w, 2); R(shade(STONE, -0.4), x + w - 2, base - y + 2, 2, y - 2); } // fallen stones
  for (const [x, w, n] of [[9, 11, 0], [25, 8, 1], [60, 9, 2], [96, 7, 3], [224, 8, 4], [264, 10, 5], [300, 8, 6], [311, 10, 7]]) leaves(R, ['#356a42', '#2f6249', '#47703c'][n % 3], x, base - Math.round(w * 0.55), w, w * 0.75, n); // bushes at its foot, clear of the door
  return finish();
}

// A whole column that stands in the castle. Its picture has the same shape as a ruin in the forest.
const PILLAR = { h: 72, y: 54 };
export function pillar() {
  const { R, finish } = pen(TILE, PILLAR.h), base = PILLAR.h - 3;
  R(shade(STONE, -0.2), 3, base - 6, 26, 7); R(shade(STONE, 0.25), 3, base - 7, 26, 2);
  for (let x = 7; x < 25; x++) R(shade(STONE, 0.3 - (x - 7) * 0.04 - ((x - 7) % 4 === 3 ? 0.18 : 0)), x, 10, 1, base - 17);
  R(shade(STONE, 0.1), 4, 3, 24, 8); R(shade(STONE, 0.45), 4, 3, 24, 2); R(shade(STONE, -0.35), 4, 10, 24, 1);
  R('', 21, 3, 7, 3); R('', 24, 6, 4, 2); // a corner has broken off, and it is cracked
  for (const [x, y] of [[13, 22], [14, 25], [13, 28], [15, 31], [17, 34], [16, 37]]) R(shade(STONE, -0.55), x, y, 1, 3);
  R('#5c9a4c', 4, 3, 11, 3); R('#86c060', 4, 3, 9, 1); R('#5c9a4c', 6, 6, 2, 4); R('#5c9a4c', 3, base - 7, 12, 3); R('#86c060', 4, base - 7, 6, 1);
  vine(R, 10, 9, 42, 2); vine(R, 21, 11, 24, 5);
  return finish();
}

// A fire in an iron bowl on a stone foot. The flame is drawn behind the bowl, like those of torches.
export const BOWL = -14; // where it burns, in world pixels from the middle of the tile
export function brazier() {
  const { R, finish } = pen(TILE, PILLAR.h), base = PILLAR.h - 3;
  R(shade(STONE, -0.2), 4, base - 7, 24, 8); R(shade(STONE, 0.3), 4, base - 8, 24, 2);
  for (let x = 10; x < 22; x++) R(shade(STONE, 0.25 - (x - 10) * 0.05), x, base - 24, 1, 17);
  R(shade(STONE, 0.35), 8, base - 26, 16, 2);
  for (const [y, x, w] of [[0, 3, 26], [1, 3, 26], [2, 4, 24], [3, 4, 24], [4, 5, 22], [5, 6, 20], [6, 8, 16], [7, 10, 12]]) { R('#3f3a4c', x, base - 34 + y, w); R('#6b6878', x, base - 34 + y, 4); }
  R('#a7a4b4', 3, base - 34, 26, 1); R('#ff9a3c', 6, base - 35, 20, 1);
  return finish();
}
// A knight of stone, who leans on his sword.
export function statue() {
  const { R, M, finish } = pen(TILE, PILLAR.h), base = PILLAR.h - 3, c = (by: number) => shade(STONE, by);
  R(c(-0.2), 2, base - 12, 28, 13); R(c(0.3), 2, base - 14, 28, 3); R(c(-0.4), 2, base - 1, 28, 2); // his plinth
  R(c(0.05), 11, base - 24, 4, 11); R(c(-0.12), 17, base - 24, 4, 11); // legs
  R(c(0.1), 9, base - 41, 14, 18); R(c(0.3), 9, base - 41, 3, 16); R(c(-0.2), 20, base - 41, 3, 18); R(c(-0.3), 9, base - 27, 14, 2); // body and belt
  M(c(0.25), 5, base - 42, 5, 6); R(c(0.1), 6, base - 36, 3, 8); R(c(-0.2), 23, base - 36, 3, 8); // shoulders and arms
  R(c(0.15), 11, base - 53, 10, 11); R(c(0.4), 11, base - 53, 3, 9); R(c(-0.15), 19, base - 52, 2, 10); R('#2b2740', 12, base - 48, 8, 2); R(c(0.35), 15, base - 57, 2, 5); // helmet
  R(c(0.45), 15, base - 32, 2, 19); R(c(0.2), 11, base - 33, 10, 2); R(c(0.3), 15, base - 37, 2, 4); // sword
  R('#5c9a4c', 4, base - 14, 7, 2); R('#86c060', 5, base - 14, 3, 1); R('#5c9a4c', 7, base - 42, 4, 2);
  return finish();
}

// What stands beside the road through the courtyard: a statue and a fire by turns, with fires nearest the gate.
export function courtLook({ court: c }: Dungeon, x: number, y: number) {
  const i = Math.floor(x / T), j = Math.floor(y / T);
  if (!c || i < c.x || i >= c.x + c.w || j < c.y || j >= c.y + c.h) return null;
  return Math.round((j - c.y - 3) / 5) % 2 ? 'statue' : 'brazier';
}
// The courtyard: a road to the gate, a wall on each side, and the light of the fires.
export function courtyard(d: Dungeon) {
  const { court: c, map, last } = d;
  if (!c) return undefined;
  const mid = (c.x + c.w / 2) * TILE, top = c.y * TILE, end = (last.y + 5) * TILE;
  const fires = map.slice(c.y, c.y + c.h).flatMap((row, k) => [...row].flatMap((ch, i) => (ch === 'r' && courtLook(d, (i + 0.5) * T, (c.y + k + 0.5) * T) === 'brazier' ? [[(i + 0.5) * TILE, (c.y + k + 0.5) * TILE]] : [])));
  return (x: CanvasRenderingContext2D) => {
    const R = (color: string, a: number, b: number, w: number, h: number) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
    for (let y = top; y < end; y += 24) { // the road, which breaks up where the forest begins
      const row = (y - top) / 24, gone = Math.max(0, (y - last.y * TILE) / (end - last.y * TILE)) * 0.9 + 0.02;
      for (let k = -3; k <= 3; k++) {
        const w = 27, a = mid + k * 28 - 14 + (row % 2 ? 7 : -7), tone = hash(k, row, 130);
        if (hash(k, row, 131) < gone) continue;
        const color = shade('#a39fac', (tone - 0.55) * 0.3);
        R('#4a4558', a - 1, y, w + 2, 24); R(color, a, y + 1, w, 22); R(shade(color, 0.25), a, y + 1, w, 2); R(shade(color, -0.2), a, y + 21, w, 2);
        if (tone < 0.16) { R('#5c9a4c', a + 3, y + 17, 9, 4); R('#86c060', a + 4, y + 17, 4, 1); }
      }
      if (y < last.y * TILE) for (const side of [mid - 116, mid + 106]) { R('#4a4558', side, y, 10, 24); R('#c6c2cf', side + 2, y + 1, 6, 21); } // its curb
    }
    for (let j = c.y - 1; j < c.y + c.h; j++) for (const i of [c.x - 1, c.x + c.w]) { // the walls, seen from above, with battlements
      if (map[j]?.[i] !== '#') continue;
      const X = i * TILE, Y = j * TILE, left = i < c.x;
      R('#56506a', X, Y, TILE, TILE); R('#77728a', X + 7, Y, 18, TILE); R('#6a657c', X + 7, Y + 15, 18, 1); R('#6a657c', X + 7, Y + 31, 18, 1);
      for (const b of [0, 16]) for (const a of [0, 24]) { R('#3b3348', X + a, Y + b, 8, 11); R('#a29fb0', X + a, Y + b, 8, 8); R('#c6c2cf', X + a, Y + b, 8, 2); }
      if (floorAt(map, left ? i + 1 : i - 1, j)) for (const [w, n] of [[12, 0.3], [6, 0.3]]) R(`rgba(18, 8, 32, ${n})`, left ? X + TILE : X - w, Y, w, TILE);
    }
    for (const [a, b] of fires) {
      const glow = x.createRadialGradient(a, b, 6, a, b, 130);
      glow.addColorStop(0, 'rgba(255, 176, 84, 0.5)'); glow.addColorStop(0.4, 'rgba(255, 150, 70, 0.2)'); glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
      x.fillStyle = glow; x.fillRect(a - 130, b - 130, 260, 260);
    }
  };
}
const floorAt = (map: readonly string[], i: number, j: number) => { const t = map[j]?.[i]; return !!t && t !== '#'; };

// The inside, where nobody has lived for a long time: the forest comes up through the floor and in over the broken walls.
// All of that is only drawn. What stops you is the same as in the map. piece and things work as in forest(). torches: where flames burn, in world pixels.
export function castle({ map, rooms, start, exit }: Dungeon) {
  const wide = map[0].length, floor = (i: number, j: number) => { const t = map[j]?.[i]; return !!t && t !== '#'; };
  // The front of a wall is two tiles high where the wall behind it is thick enough, or else one.
  const front = (i: number, j: number) => (floor(i, j) ? 0 : floor(i, j + 1) ? 1 : floor(i, j + 2) && !floor(i, j - 1) ? 2 : 0);
  const thin = (i: number, j: number) => front(i, j) === 1 && floor(i, j - 1); // a wall inside a room
  const lit = (i: number, j: number) => front(i, j) === 1 && (thin(i, j) ? i % 4 === 1 && front(i - 1, j) === 1 && front(i + 1, j) === 1 : front(i, j - 1) === 2 && i % 5 === 2 && hash(Math.floor(i / 5), j, 120) < 0.8);
  const torches = map.flatMap((row, j) => [...row].flatMap((_, i) => (lit(i, j) ? [{ x: (i + 0.5) * T, y: j * T + 1 }] : [])));
  const has = (r: Dungeon['rooms'][number], p: { x: number; y: number }) => p.x >= r.x * T && p.x < (r.x + r.w) * T && p.y >= r.y * T && p.y < (r.y + r.h) * T;
  const rugs = rooms.filter((r, k) => has(r, start) || has(r, exit) || hash(r.x, r.y, k) < 0.4).map(r => {
    const mx = r.x + Math.floor(r.w / 2), my = r.y + Math.floor(r.h / 2), entry = has(r, start);
    return { x: mx - 2, y: my - 2, w: 4, h: entry ? r.y + r.h - my + 2 : 4 };
  });

  // Some columns have fallen, and a pine has grown in their place.
  const grown = (i: number, j: number) => map[j]?.[i] === 'r' && hash(i, j, 140) < 0.13;
  const hung = (i: number, j: number) => floor(i, j + 1) && front(i, j) === 1 && front(i, j - 1) === 2 && i % 5 === 0 && hash(i, j, 118) < 0.55; // a banner
  // How many tiles each one is from the nearest wall, up to 3.
  const far = map.map((row, j) => [...row].map((_, i) => { for (let n = 0; n < 3; n++) for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) if (!floor(i + a, j + b)) return n; return 3; }));
  // How much of the forest there is at a place on the floor, in pixels of the art: grass grows above GREEN. Most near walls and trees.
  const GREEN = 0.635;
  const wild = (px: number, py: number) => {
    const i = Math.floor(px / TILE), j = Math.floor(py / TILE), u = px / TILE - 0.5, v = py / TILE - 0.5, a = Math.floor(u), b = Math.floor(v), at = (p: number, q: number) => far[b + q]?.[a + p] ?? 0;
    const deep = (at(0, 0) * (a + 1 - u) + at(1, 0) * (u - a)) * (b + 1 - v) + (at(0, 1) * (a + 1 - u) + at(1, 1) * (u - a)) * (v - b);
    let tree = 0;
    for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) if (grown(i + p, j + q)) tree = Math.max(tree, 0.5 - Math.hypot(px - (i + p + 0.5) * TILE, py - (j + q + 0.6) * TILE) / 130);
    return hills(px, py, 190, 141) * 0.52 + hills(px, py, 46, 142) * 0.3 + hills(px, py, 12, 143) * 0.14 + Math.max(0, 0.16 - deep * 0.08) + tree;
  };
  // How many pixels are missing from the top of a wall's front, in steps the size of its bricks. Little where something hangs on it.
  const crumbled = (px: number, j: number, up: number) => {
    const i = Math.floor(px / TILE), b = Math.floor(px / 8), n = hills(b * 8, j * TILE, 90, 144) * 0.75 + hash(b, j, 145) * 0.25;
    return Math.min(lit(i, j + up - 1) || hung(i, j + up - 1) ? 8 : up === 2 ? 16 : 8, Math.max(0, Math.floor((n - 0.52) * 12)) * 8);
  };

  function* piece(left: number, top: number) {
    const { c: ground, x } = canvas(PIECE * TILE, PIECE * TILE), { c: over, x: fx } = canvas(PIECE * TILE, PIECE * TILE), { c: patch, x: px } = canvas(TILE, TILE);
    const { trees, edging, litters, creepers, stones } = growth(), leafy = (i: number, j: number) => wild((i + 0.5) * TILE, (j + 0.5) * TILE) > GREEN;
    const R = (color: string, a: number, b: number, w: number, h = 1) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
    function* tiles(more: number, visit: (i: number, j: number, X: number, Y: number) => void) {
      for (let j = Math.max(0, top * PIECE - more); j < Math.min(map.length, (top + 1) * PIECE + more); j++) {
        for (let i = Math.max(0, left * PIECE - more); i < Math.min(wide, (left + 1) * PIECE + more); i++) visit(i, j, i * TILE, j * TILE);
        if (j % 4 === 3) yield;
      }
    }
    R('#12241f', 0, 0, ground.width, ground.height); // the dark forest outside
    x.translate(-left * PIECE * TILE, -top * PIECE * TILE); fx.translate(-left * PIECE * TILE, -top * PIECE * TILE);

    yield* tiles(0, (i, j, X, Y) => {
      if (!floor(i, j)) return;
      const tone = hash(i, j, 100), worn = hills(X, Y, 150, 101), color = shade(tone < 0.33 ? '#625d72' : tone < 0.66 ? '#69647a' : '#5c576b', worn * 0.16 - 0.2);
      R(shade(color, -0.4), X, Y, TILE, TILE); // joints, then one big slab or four small ones
      const slab = (a: number, b: number, w: number, h: number) => { R(color, X + a, Y + b, w, h); R(shade(color, 0.14), X + a, Y + b, w, 1); R(shade(color, 0.08), X + a, Y + b, 1, h); R(shade(color, -0.16), X + a, Y + b + h - 1, w, 1); };
      if (hash(i, j, 102) < 0.38) { for (const [a, b] of [[0, 0], [16, 0], [0, 16], [16, 16]]) if (hash(i * 2 + a, j * 2 + b, 146) > 0.025) slab(a, b, 15, 15); else for (let k = 0; k < 15; k++) { const from = Math.floor(hash(X + a, Y + b + k, 168) * 3), w = 15 - from - Math.floor(hash(Y + b + k, X + a, 169) * 3); R(k < 3 ? '#2f2a38' : shade(color, -0.55), X + a + from, Y + b + k, w); R('#4b463f', X + a + from + 2, Y + b + k, k > 3 ? w - 5 : 0); } } // some are gone
      else if (hash(i, j, 147) < 0.08) { slab(0, 0, 13, 31); slab(15, 2, 16, 12); slab(14, 16, 17, 15); } // broken in three
      else slab(0, 0, 31, 31);
      for (let k = 0; k < 5; k++) R(shade(color, hash(i, j, k + 110) < 0.5 ? -0.14 : 0.1), X + 2 + Math.floor(hash(i, j, k + 103) * 26), Y + 2 + Math.floor(hash(j, i, k + 103) * 26), 2, 1);
      if (hash(i, j, 115) < 0.1) { let a = X + 8 + Math.floor(tone * 14), b = Y + 2; for (let k = 0; k < 9; k++) { R(shade(color, -0.45), a, b, 1, 3); b += 3; a += hash(k, i, j) < 0.5 ? -1 : 2; } } // a crack
    });
    for (const r of rooms) { // a band of pale stone in the floor, one tile from the walls
      const a = (r.x + 1) * TILE + 8, b = (r.y + 1) * TILE + 8, w = (r.w - 2) * TILE - 16, h = (r.h - 2) * TILE - 16;
      for (const [u, v, p, q] of [[a, b, w, 12], [a, b + h - 12, w, 12], [a, b, 12, h], [a + w - 12, b, 12, h]]) { R('#3b3348', u, v, p, q); R('#8a849c', u + 2, v + 2, p - 4, q - 4); }
      for (const [u, v] of [[a, b], [a + w - 20, b], [a, b + h - 20], [a + w - 20, b + h - 20]]) if (hash(u, v, 148) < 0.5) { R('#3b3348', u, v, 20, 20); R(shade(GOLD, -0.2), u + 3, v + 3, 14, 14); R(shade(GOLD, -0.45), u + 6, v + 6, 8, 8); }
    }
    for (const r of rugs) {
      const X = r.x * TILE, Y = r.y * TILE, w = r.w * TILE, h = r.h * TILE;
      const red = '#7f3440', gold = '#a08a4e'; // faded
      R('#3f2030', X + 4, Y + 4, w - 8, h - 8); R(red, X + 6, Y + 6, w - 12, h - 12); R(gold, X + 10, Y + 10, w - 20, h - 20); R(shade(red, -0.12), X + 12, Y + 12, w - 24, h - 24);
      for (let b = Y + 30; b < Y + h - 30; b += 20) for (let a = X + 30; a < X + w - 30; a += 20) { R(shade(red, 0.14), a + 2, b, 4, 8); R(shade(red, 0.14), a, b + 2, 8, 4); R(gold, a + 3, b + 3, 2, 2); }
      for (let b = Y + 4; b < Y + h - 4; b += 2) for (let a = X + 4; a < X + w - 4; a += 2) { // holes, most of them along the edges
        const edge = Math.min(a - X, b - Y, X + w - a, Y + h - b), n = hills(a, b, 22, 149) * 0.7 + hills(a, b, 7, 150) * 0.3 + Math.max(0, 0.22 - edge * 0.012);
        if (n > 0.76) R(n > 0.79 ? '#57526a' : '#3f2030', a, b, 2, 2);
      }
    }
    yield;
    // Grass and earth over all of that, with moss in the joints around it.
    yield* tiles(0, (i, j, X, Y) => {
      if (!floor(i, j)) return;
      const picture = px.createImageData(TILE, TILE);
      for (let q = 0; q < TILE; q++) for (let p = 0; p < TILE; p++) {
        const a = X + p, b = Y + q, n = wild(a, b) + (hash(a, b, 151) - 0.5) * 0.02, speck = hash(a >> 1, b, 152), joint = p % 16 === 15 || q % 16 === 15;
        const color = n > GREEN + 0.02 ? GRASS[Math.max(0, Math.min(3, Math.floor(hills(a, b, 34, 5) * 2.4 + hills(a, b, 9, 6) * 0.9 + (speck > 0.92 ? 1 : 0))))]
          : n > GREEN ? DIRT[speck > 0.5 ? 1 : 0] : joint && n > GREEN - 0.14 ? GRASS[speck > 0.6 ? 2 : 0] : n > GREEN - 0.05 && speck > 0.86 ? GRASS[1] : null;
        if (color) picture.data.set([...color, 255], (q * TILE + p) * 4);
      }
      px.putImageData(picture, 0, 0); x.drawImage(patch, X, Y);
      for (let k = 0; k < 5; k++) { // tufts of grass and flowers
        const a = X + Math.floor(hash(i, j, k + 20) * 28), b = Y + 5 + Math.floor(hash(i, j, k + 30) * 24), kind = hash(i, j, k + 40), n = wild(a, b);
        if (n < GREEN - 0.06) continue;
        if (kind < 0.7) for (const [dx, h] of [[0, 4], [2, 6], [4, 4]]) R(dx === 2 ? '#86c060' : '#356848', a + dx, b - h, 1, h);
        else if (n > GREEN + 0.05 && hills(X, Y, 120, 8) > 0.5) { const c = ['#f6e9dc', '#f8e26a', '#c9a8f2', '#ff9ab0'][Math.floor(hills(X, Y, 200, 12) * 4)]; R('#356848', a + 1, b, 1, 3); R(c, a, b - 1, 3, 1); R(c, a + 1, b - 2, 1, 3); }
      }
      if (hash(i, j, 50) < (leafy(i, j) ? 0.2 : 0.05)) x.drawImage(litters[Math.floor(hash(i, j, 51) * litters.length)], X + Math.floor(hash(i, j, 52) * 14), Y + Math.floor(hash(i, j, 53) * 16));
    });
    yield* tiles(3, (i, j, X, Y) => {
      if (floor(i, j) && map[j][i] !== 'r' && hash(i, j, 54) < (far[j][i] < 3 ? 0.022 : 0.005)) x.drawImage(creepers[Math.floor(hash(i, j, 55) * creepers.length)], X + 16 - CREEPER.w / 2, Y + 16 - CREEPER.h / 2);
      if (!grown(i, j)) return;
      const cx = X + 19, cy = Y + 22, soft = x.createRadialGradient(cx, cy, 6, cx, cy, 64); // the shade under a pine, and its roots
      soft.addColorStop(0, 'rgba(10, 28, 26, 0.55)'); soft.addColorStop(0.45, 'rgba(10, 28, 26, 0.26)'); soft.addColorStop(1, 'rgba(10, 28, 26, 0)');
      x.fillStyle = soft; x.fillRect(cx - 64, cy - 64, 128, 128);
      for (let k = 0; k < 6; k++) root(R, X + 16, Y + 22, k * 1.05 + hash(i, j, k + 153), 22 + hash(i, j, k + 160) * 22, i * 7 + j + k);
      for (const [a, b] of [[-14, 14], [22, 20]]) if (hash(i + a, j, 167) < 0.7) x.drawImage(stones, X + a, Y + b); // what is left of the column
    });
    // Shade beside the walls and under the columns, then the walls themselves.
    yield* tiles(1, (i, j, X, Y) => {
      if (floor(i, j)) {
        const dim = (a: number, b: number, w: number, h: number, n: number) => R(`rgba(18, 8, 32, ${n})`, X + a, Y + b, w, h);
        if (!floor(i, j - 1)) { dim(0, 0, TILE, 8, 0.45); dim(0, 8, TILE, 6, 0.25); }
        if (!floor(i - 1, j)) { dim(0, 0, 6, TILE, 0.35); dim(6, 0, 4, TILE, 0.18); }
        if (map[j][i] === 'r') { dim(4, 14, 30, 18, 0.4); dim(28, 20, 18, 10, 0.25); }
        return;
      }
      if (front(i, j)) return;
      let near = false;
      for (let b = -1; b <= 3; b++) for (let a = -1; a <= 1; a++) near ||= floor(i + a, j + b);
      if (!near) { // undergrowth outside, which fades into the dark
        let beside = false;
        for (let b = -2; b <= 4; b++) for (let a = -2; a <= 2; a++) beside ||= floor(i + a, j + b);
        for (let b = 0; b < TILE; b += 2) for (let a = 0; a < TILE; a += 2) { const n = hills(X + a, Y + b, 30, 174) * 0.6 + hills(X + a, Y + b, 9, 175) * 0.4; if (n > (beside ? 0.42 : 0.62)) R(n > 0.64 ? '#1d3a2c' : '#183026', X + a, Y + b, 2, 2); }
        return;
      }
      const whole = (n: number) => hash(i, j, n) > 0.1; // here and there the pale rim has broken off, but never the edge, or you could not tell the wall from the floor
      R('#332b42', X, Y, TILE, TILE); // the top of the wall, with a pale rim
      for (const b of [0, 16]) for (let a = b ? -8 : 0; a < TILE; a += 16) { // of big stones, some of them gone
        const from = Math.max(0, a), w = Math.min(TILE, a + 15) - from, tone = a < 0 || a > 16 ? 0.5 : hash(X + a, Y + b, 116);
        if (tone > 0.12) { const color = shade('#564f66', tone * 0.2 - 0.15); R(color, X + from, Y + b, w, 15); R(shade(color, 0.14), X + from, Y + b, w); }
      }
      for (let b = 0; b < TILE; b += 2) for (let a = 0; a < TILE; a += 2) { // moss on it, darker than the grass you can walk on
        const n = hills(X + a, Y + b, 60, 174) * 0.6 + hills(X + a, Y + b, 11, 175) * 0.4;
        if (n > 0.53) R(`rgb(${GRASS[n > 0.66 ? 2 : n > 0.58 ? 1 : 0].map(c => c * 0.62).join()})`, X + a, Y + b, 2, 2);
      }
      const rim = '#a29fb0', edge = '#56506a';
      if (floor(i, j - 1)) { R(edge, X, Y, TILE, 5); R(whole(170) ? rim : '#77728a', X, Y, TILE, 3); }
      if (front(i, j + 1)) { R(edge, X, Y + 27, TILE, 5); R(whole(171) ? rim : '#77728a', X, Y + 29, TILE, 3); }
      if (floor(i - 1, j) || front(i - 1, j)) { R(edge, X, Y, 5, TILE); R(whole(172) ? rim : '#77728a', X, Y, 3, TILE); }
      if (floor(i + 1, j) || front(i + 1, j)) { R(edge, X + 27, Y, 5, TILE); R(whole(173) ? rim : '#77728a', X + 29, Y, 3, TILE); }
    });
    // The pines outside, as in the forest, and a few on top of the walls. None may cover the floor above it.
    yield* tiles(2, (i, j, X, Y) => {
      if (floor(i, j) || front(i, j) || [-1, 0, 1].some(a => floor(i + a, j - 1))) return;
      let out = 3;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (floor(i + a, j + b) || front(i + a, j + b)) out = Math.min(out, Math.max(Math.abs(a), Math.abs(b)) - 1);
      if (hash(i, j, 60) > (out ? 0.66 : 0.34)) return;
      const kind = Math.floor(hash(i, j, 62) * trees.length), side = +floor(i - 1, j) - +floor(i + 1, j);
      x.drawImage(trees[kind][out], Math.round(X + 16 - TREE.w / 2 + (side ? side * 8 : (hash(i, j, 63) - 0.5) * 14)), Y + TILE - TREE.h - Math.floor(hash(i, j, 64) * 8));
    });
    yield* tiles(1, (i, j, X, Y) => {
      const up = front(i, j);
      if (!up) return;
      const P = (c: string, a: number, b: number, w: number, h = 1) => R(c, a, b, w, h);
      for (let row = 0; row < 4; row++) { // bricks, in rows that carry on from tile to tile
        const b = Y + row * 8, line = j * 4 + row, tall = 0.12 * (up - 1) + row * -0.03;
        if (up === 2 || !front(i, j - 1)) { for (let a = 0; a < TILE; a += 8) if (row * 8 >= crumbled(X + a, j, up)) R(shade(STONE, -0.58), X + a, b, 8, 8); }
        else for (let a = 0; a < TILE; a += 8) if (TILE + row * 8 >= crumbled(X + a, j - 1, 2)) R(shade(STONE, -0.58), X + a, b, 8, 8);
        for (let a = line % 2 ? -8 : 0; a < TILE; a += 16) {
          const tone = hash(i * 2 + Math.floor((a + 8) / 16) + (line % 2 ? 0 : 50), line, 117), from = Math.max(0, a), w = Math.min(TILE, a + 15) - from, split = line % 2 && (a < 0 || a > 16);
          const color = shade(!split && tone > 0.84 ? '#5f7f5c' : '#7f7a8e', (split ? 0.4 : tone) * 0.24 - 0.2 + tall);
          const gone = !split && tone < 0.025; // it fell out
          for (let c = from; c < from + w; c++) if ((front(i, j - 1) ? TILE + row * 8 : row * 8) >= crumbled(X + c, front(i, j - 1) ? j - 1 : j, front(i, j - 1) ? 2 : up)) { R(gone ? '#2a2236' : color, X + c, b, 1, 7); R(gone ? '#1b1526' : shade(color, 0.16), X + c, b, 1, gone ? 3 : 1); }
        }
      }
      if (floor(i, j + 1)) { R('#3b3348', X, Y + 27, TILE, 5); R('#5d566c', X, Y + 26, TILE, 1); }
      if (!front(i, j - 1)) for (let a = 0; a < TILE; a += 8) { // its upper edge, with moss
        const b = Y + crumbled(X + a, j, up);
        R('#a29fb0', X + a, b, 8, 3); R('#56506a', X + a, b + 3, 8, 2);
        if (hash(X + a, j, 176) < 0.6) for (let c = 0; c < 8; c++) { R('#5c9a4c', X + a + c, b, 1, 3 + Math.floor(hash(X + a + (c >> 1), j, 177) * 5)); R('#86c060', X + a + c, b, 1, 1); }
      }
      if (lit(i, j)) torch(P, X + 16, Y);
      else if (hung(i, j)) rag(P, X + 8, Y - 20, 30, i + j);
    });
    // What grows over the walls and along their feet, with fallen stones. Below the floor it goes in front of whoever stands there.
    const plant = (to: CanvasRenderingContext2D, cx: number, cy: number, n: number) => {
      const pick = hash(cx, cy, n), p = pick < 0.06 ? edging.rock : pick < 0.1 ? edging.toadstools : edging.bushes[Math.floor(hash(cx, cy, n + 1) * 4)][pick < 0.5 ? 0 : pick < 0.85 ? 1 : 2];
      to.drawImage(p, Math.round(cx - p.width / 2 + (hash(cx, cy, n + 2) - 0.5) * 9), Math.round(cy - p.height / 2 + (hash(cx, cy, n + 3) - 0.5) * 6));
    };
    yield* tiles(3, (i, j, X, Y) => {
      const up = front(i, j);
      if (up && !front(i, j - 1)) {
        const high = up * TILE, lush = hills(X, Y, 130, 178);
        if (hash(i, j, 179) < 0.08 && !lit(i, j + up - 1)) { const a = X + 16, from = Y + crumbled(a, j, up) - 4; for (const way of [1.2, 1.9]) root(R, a, from, way, Y + high - from + 8, i + j + way * 10); } // over the wall and down
        for (const k of [5, 15, 26]) if (hash(i, j, k + 180) < lush * 0.55) { const from = crumbled(X + k, j, up); vine(R, X + k, Y + from, Math.floor((high - from) * (0.35 + hash(i, j, k + 210) * 0.65)), i + k); }
      }
      if (floor(i, j)) return;
      const clump = hills(X, Y, 75, 185) > 0.5 ? 0.75 : 0.18, inner = thin(i, j) || floor(i - 1, j) && floor(i + 1, j); // few on walls inside a room, or you could not see them
      const foot = Math.floor(hills(X, Y, 90, 144) * 10) > 5;
      if (floor(i, j + 1)) {
        if (hash(i, j, 240) < (foot ? 0.2 : 0.04)) x.drawImage(stones, X + 2, Y + TILE - 4);
        for (const k of [5, 16, 27]) if (hash(i, j, k + 241) < (leafy(i, j + 1) ? 0.6 : 0.15) * (inner ? 0.2 : clump)) plant(x, X + k, Y + TILE - 2, 70);
      }
      for (const k of [5, 16, 27]) {
        if (floor(i + 1, j) && hash(i, j, k + 270) < (leafy(i + 1, j) ? 0.75 : 0.3) * (inner ? 0.3 : clump)) plant(x, X + TILE - 9, Y + k, 71);
        if (floor(i - 1, j) && hash(i, j, k + 300) < (leafy(i - 1, j) ? 0.75 : 0.3) * (inner ? 0.3 : clump)) plant(x, X + 9, Y + k, 72);
        if (floor(i, j - 1) && !(Math.abs(X + k - start.x * DETAIL) < 46 && Math.abs(Y - start.y * DETAIL) < 90) && hash(i, j, k + 330) < (leafy(i, j - 1) ? 0.9 : 0.45) * (inner ? 0.25 : clump)) plant(fx, X + k, Y + 8, 73);
      }
    });
    // The way in, below the place where you start: daylight from outside.
    const dx = start.x * DETAIL, dy = (Math.floor(start.y / T) + 2) * TILE;
    R('#3b3348', dx - 30, dy, 60, 26); R('#dfe8c0', dx - 24, dy, 48, 26); R('#9fc07a', dx - 24, dy + 12, 48, 14);
    const day = x.createLinearGradient(0, dy, 0, dy - 70);
    day.addColorStop(0, 'rgba(240, 246, 200, 0.4)'); day.addColorStop(1, 'rgba(240, 246, 200, 0)');
    x.fillStyle = day; x.fillRect(dx - 24, dy - 70, 48, 70);
    yield;
    for (const t of torches) { // warm light around each torch
      const a = t.x * DETAIL, b = t.y * DETAIL + 20, glow = x.createRadialGradient(a, b, 4, a, b, 150);
      glow.addColorStop(0, 'rgba(255, 176, 84, 0.5)'); glow.addColorStop(0.4, 'rgba(255, 150, 70, 0.22)'); glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
      x.fillStyle = glow; x.fillRect(a - 150, b - 150, 300, 300);
    }
    for (const r of rooms) for (let k = 0; k < 2; k++) { // daylight, where the roof has fallen in
      const a = (r.x + 3 + hash(r.x, r.y, k + 360) * (r.w - 6)) * TILE, b = (r.y + 3 + hash(r.y, r.x, k + 362) * (r.h - 6)) * TILE, glow = x.createRadialGradient(a, b, 10, a, b, 130);
      glow.addColorStop(0, 'rgba(226, 240, 170, 0.3)'); glow.addColorStop(0.5, 'rgba(214, 232, 160, 0.14)'); glow.addColorStop(1, 'rgba(214, 232, 160, 0)');
      x.fillStyle = glow; x.fillRect(a - 130, b - 130, 260, 260);
    }
    return { ground, front: over };
  }
  const things = map.flatMap((row, j) => [...row].flatMap((ch, i) => {
    if (ch !== 'r') return [];
    const at = { x: (i + 0.5) * T, y: (j + 0.5) * T }, n = hash(i, j, 141);
    if (grown(i, j)) return [{ ...at, look: `tree-${Math.floor(hash(i, j, 142) * growth().trees.length)}-${n < 0.25 ? 0 : n < 0.65 ? 1 : 2}`, foot: TRUNK.y / TRUNK.h }];
    return [{ ...at, look: n < 0.68 ? 'pillar' : `column-${Math.floor(hash(i, j, 143) * 4)}`, foot: PILLAR.y / PILLAR.h }]; // both pictures have the same shape
  }));
  return { piece, things, torches };
}
