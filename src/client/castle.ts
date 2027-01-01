// The castle: its gate at the end of the forest, and how it looks inside. Drawn from the map alone, like the forest.
import type { Dungeon } from '../shared/dungeon.js';
import { T } from '../shared/rules.js';
import { DETAIL, canvas, pen, shade } from './art.js';
import { PIECE, hash, hills, masonry, moss, vine } from './forest.js';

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
function window(R: Pen, cx: number, y: number) {
  [2, 4, 6, 8, 10].forEach((n, i) => R(shade(STONE, 0.3), cx - n / 2 - 2, y + i - 2, n + 4));
  R(shade(STONE, 0.3), cx - 7, y + 3, 14, 17); R(shade(STONE, -0.35), cx - 8, y + 20, 16, 3);
  [2, 4, 6, 8, 10].forEach((n, i) => R('#ffc766', cx - n / 2, y + i, n)); R('#ffc766', cx - 5, y + 5, 10, 15); R('#ffe7a8', cx - 4, y + 9, 3, 8);
  R('#5a3b2c', cx - 1, y, 2, 20); R('#5a3b2c', cx - 5, y + 10, 10, 2);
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
  const battlements = (h: number) => (x: number) => (Math.floor(x / 10) % 2 ? h : h - 9);
  masonry(R, 34, GATE.w - 68, base, battlements(104), 90, 4); // the wall
  masonry(R, mid - 52, 104, base, battlements(138), 91, 4); // the gatehouse
  for (const x of [2, GATE.w - 66]) { // round towers, darker to the right
    masonry(R, x, 64, base, battlements(166), 92, 4);
    R(shade(STONE, -0.45), x, base - 128, 64, 3); R(shade(STONE, 0.3), x - 1, base - 131, 66, 3);
    window(R, x + 32, base - 112);
    banner(R, x + 24, base - 80, 42);
  }
  R(shade(STONE, -0.45), mid - 52, base - 112, 104, 3); R(shade(STONE, 0.3), mid - 54, base - 115, 108, 3);
  window(R, mid, base - 106);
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
  moss(R, 34, GATE.w - 68, base, battlements(104), 90); moss(R, 2, 64, base, battlements(166), 92); moss(R, GATE.w - 66, 64, base, battlements(166), 93);
  for (const [x, n] of [[8, 70], [15, 40], [84, 60], [92, 34], [232, 48], [240, 72], [302, 84], [310, 50]]) vine(R, x, base - 92, n, x);
  return finish();
}

// A whole column that stands in the castle. Its picture has the same shape as a ruin in the forest.
const PILLAR = { h: 72, y: 54 };
export function pillar() {
  const { R, finish } = pen(TILE, PILLAR.h), base = PILLAR.h - 3;
  R(shade(STONE, -0.2), 3, base - 6, 26, 7); R(shade(STONE, 0.25), 3, base - 7, 26, 2);
  for (let x = 7; x < 25; x++) R(shade(STONE, 0.3 - (x - 7) * 0.04 - ((x - 7) % 4 === 3 ? 0.18 : 0)), x, 10, 1, base - 17);
  R(shade(STONE, 0.1), 4, 3, 24, 8); R(shade(STONE, 0.45), 4, 3, 24, 2); R(shade(STONE, -0.35), 4, 10, 24, 1);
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

// The inside. piece and things work as in forest(). torches: where flames burn, in world pixels.
export function castle({ map, rooms, start, exit }: Dungeon) {
  const wide = map[0].length, floor = (i: number, j: number) => { const t = map[j]?.[i]; return !!t && t !== '#'; };
  // The front of a wall is two tiles high where the wall behind it is thick enough, or else one.
  const front = (i: number, j: number) => (floor(i, j) ? 0 : floor(i, j + 1) ? 1 : floor(i, j + 2) && !floor(i, j - 1) ? 2 : 0);
  const thin = (i: number, j: number) => front(i, j) === 1 && floor(i, j - 1); // a wall inside a room
  const lit = (i: number, j: number) => front(i, j) === 1 && (thin(i, j) ? i % 4 === 1 && front(i - 1, j) === 1 && front(i + 1, j) === 1 : front(i, j - 1) === 2 && i % 5 === 2 && hash(Math.floor(i / 5), j, 120) < 0.85);
  const torches = map.flatMap((row, j) => [...row].flatMap((_, i) => (lit(i, j) ? [{ x: (i + 0.5) * T, y: j * T + 1 }] : [])));
  const has = (r: Dungeon['rooms'][number], p: { x: number; y: number }) => p.x >= r.x * T && p.x < (r.x + r.w) * T && p.y >= r.y * T && p.y < (r.y + r.h) * T;
  const rugs = rooms.filter((r, k) => has(r, start) || has(r, exit) || hash(r.x, r.y, k) < 0.4).map(r => {
    const mx = r.x + Math.floor(r.w / 2), my = r.y + Math.floor(r.h / 2), entry = has(r, start);
    return { x: mx - 2, y: my - 2, w: 4, h: entry ? r.y + r.h - my + 2 : 4 };
  });

  function* piece(left: number, top: number) {
    const { c: ground, x } = canvas(PIECE * TILE, PIECE * TILE), { c: over } = canvas(1, 1);
    const R = (color: string, a: number, b: number, w: number, h: number) => { x.fillStyle = color; x.fillRect(a, b, w, h); };
    function* tiles(more: number, visit: (i: number, j: number, X: number, Y: number) => void) {
      for (let j = Math.max(0, top * PIECE - more); j < Math.min(map.length, (top + 1) * PIECE + more); j++) {
        for (let i = Math.max(0, left * PIECE - more); i < Math.min(wide, (left + 1) * PIECE + more); i++) visit(i, j, i * TILE, j * TILE);
        if (j % 4 === 3) yield;
      }
    }
    R(DARK, 0, 0, ground.width, ground.height);
    x.translate(-left * PIECE * TILE, -top * PIECE * TILE);

    yield* tiles(0, (i, j, X, Y) => {
      if (!floor(i, j)) return;
      const tone = hash(i, j, 100), worn = hills(X, Y, 150, 101), color = shade(tone < 0.33 ? '#625d72' : tone < 0.66 ? '#69647a' : '#5c576b', worn * 0.16 - 0.2);
      R(shade(color, -0.4), X, Y, TILE, TILE); // joints, then one big slab or four small ones
      const slab = (a: number, b: number, w: number, h: number) => { R(color, X + a, Y + b, w, h); R(shade(color, 0.14), X + a, Y + b, w, 1); R(shade(color, 0.08), X + a, Y + b, 1, h); R(shade(color, -0.16), X + a, Y + b + h - 1, w, 1); };
      if (hash(i, j, 102) < 0.3) for (const [a, b] of [[0, 0], [16, 0], [0, 16], [16, 16]]) slab(a, b, 15, 15); else slab(0, 0, 31, 31);
      for (let k = 0; k < 5; k++) R(shade(color, hash(i, j, k + 110) < 0.5 ? -0.14 : 0.1), X + 2 + Math.floor(hash(i, j, k + 103) * 26), Y + 2 + Math.floor(hash(j, i, k + 103) * 26), 2, 1);
      if (hash(i, j, 115) < 0.07) { let a = X + 8 + Math.floor(tone * 14), b = Y + 2; for (let k = 0; k < 9; k++) { R(shade(color, -0.45), a, b, 1, 3); b += 3; a += hash(k, i, j) < 0.5 ? -1 : 2; } } // a crack
    });
    for (const r of rooms) { // a band of pale stone in the floor, one tile from the walls
      const a = (r.x + 1) * TILE + 8, b = (r.y + 1) * TILE + 8, w = (r.w - 2) * TILE - 16, h = (r.h - 2) * TILE - 16;
      for (const [u, v, p, q] of [[a, b, w, 12], [a, b + h - 12, w, 12], [a, b, 12, h], [a + w - 12, b, 12, h]]) { R('#3b3348', u, v, p, q); R('#8a849c', u + 2, v + 2, p - 4, q - 4); }
      for (const [u, v] of [[a, b], [a + w - 20, b], [a, b + h - 20], [a + w - 20, b + h - 20]]) { R('#3b3348', u, v, 20, 20); R(GOLD, u + 3, v + 3, 14, 14); R(shade(GOLD, -0.35), u + 6, v + 6, 8, 8); }
    }
    for (const r of rugs) {
      const X = r.x * TILE, Y = r.y * TILE, w = r.w * TILE, h = r.h * TILE;
      R('#4a1d2b', X + 4, Y + 4, w - 8, h - 8); R(RED, X + 6, Y + 6, w - 12, h - 12); R(GOLD, X + 10, Y + 10, w - 20, h - 20); R(shade(RED, -0.12), X + 12, Y + 12, w - 24, h - 24);
      for (let b = Y + 30; b < Y + h - 30; b += 20) for (let a = X + 30; a < X + w - 30; a += 20) { R(shade(RED, 0.14), a + 2, b, 4, 8); R(shade(RED, 0.14), a, b + 2, 8, 4); R(GOLD, a + 3, b + 3, 2, 2); }
    }
    yield;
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
      if (!near) return;
      R('#332b42', X, Y, TILE, TILE); // the top of the wall, with a pale rim
      if (hash(i, j, 116) < 0.5) R('#3a3149', X + 5, Y + 6, 20, 2);
      const rim = '#a29fb0', edge = '#56506a';
      if (floor(i, j - 1)) { R(edge, X, Y, TILE, 5); R(rim, X, Y, TILE, 3); }
      if (front(i, j + 1)) { R(edge, X, Y + 27, TILE, 5); R(rim, X, Y + 29, TILE, 3); }
      if (floor(i - 1, j) || front(i - 1, j)) { R(edge, X, Y, 5, TILE); R(rim, X, Y, 3, TILE); }
      if (floor(i + 1, j) || front(i + 1, j)) { R(edge, X + 27, Y, 5, TILE); R(rim, X + 29, Y, 3, TILE); }
    });
    yield* tiles(1, (i, j, X, Y) => {
      const up = front(i, j);
      if (!up) return;
      const P = (c: string, a: number, b: number, w: number, h = 1) => R(c, a, b, w, h);
      for (let row = 0; row < 4; row++) { // bricks, in rows that carry on from tile to tile
        const b = Y + row * 8, line = j * 4 + row, tall = 0.12 * (up - 1) + row * -0.03;
        R(shade(STONE, -0.58), X, b, TILE, 8);
        for (let a = line % 2 ? -8 : 0; a < TILE; a += 16) {
          const tone = hash(i * 2 + Math.floor((a + 8) / 16) + (line % 2 ? 0 : 50), line, 117), from = Math.max(0, a), w = Math.min(TILE, a + 15) - from, color = shade('#7f7a8e', (line % 2 && (a < 0 || a > 16) ? 0.4 : tone) * 0.24 - 0.2 + tall);
          R(color, X + from, b, w, 7); R(shade(color, 0.16), X + from, b, w, 1);
        }
      }
      if (floor(i, j + 1)) { R('#3b3348', X, Y + 27, TILE, 5); R('#5d566c', X, Y + 26, TILE, 1); }
      if (!front(i, j - 1)) { R('#a29fb0', X, Y, TILE, 3); R('#56506a', X, Y + 3, TILE, 2); }
      if (lit(i, j)) torch(P, X + 16, Y);
      else if (floor(i, j + 1) && front(i, j - 1) === 2 && i % 5 === 0 && hash(i, j, 118) < 0.55) banner(P, X + 8, Y - 20, 30);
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
    return { ground, front: over };
  }
  const things = map.flatMap((row, j) => [...row].flatMap((ch, i) => (ch === 'r' ? [{ x: (i + 0.5) * T, y: (j + 0.5) * T, look: 'pillar', foot: PILLAR.y / PILLAR.h }] : [])));
  return { piece, things, torches };
}
