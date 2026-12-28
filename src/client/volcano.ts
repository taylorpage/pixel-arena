// The volcano: how the other kind of dungeon looks. It works like forest.ts, but the ground is an island in a sea of lava.
// Lava is left see-through in every piece, and moves underneath: see lava().
import type { Room } from '../shared/dungeon.js';
import { T, solid } from '../shared/rules.js';
import { DETAIL, canvas, pen, shade } from './art.js';
import { LOOKS, PIECE, RUIN, SIZES, THING, TRUNK, blob, hash, hills, masonry, shrub, type Pen, type Picture } from './forest.js';

const TILE = T * DETAIL, NIGHT = '#24141c', HOT = ['#8f2a14', '#d4511a', '#f98f2a', '#ffc94a', '#fff0a0'];
const rgb = (color: string) => [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
const mix = (a: string, b: string, by: number) => '#' + rgb(a).map((v, k) => Math.round(v * (1 - by) + rgb(b)[k] * by).toString(16).padStart(2, '0')).join('');
const BASALT = '#574a54', CHAR = '#44343a';
const KINDS = 6, VENT = 3; // tall things, and which of them smokes

// A line that gets thinner toward its end, lit from the left.
function limb(R: Pen, color: string, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
  for (let k = 0; k <= n; k++) {
    const t = k / n, w = Math.max(1, Math.round(w0 + (w1 - w0) * t)), x = Math.round(x0 + (x1 - x0) * t - w / 2), y = Math.round(y0 + (y1 - y0) * t);
    R(color, x, y, w, Math.max(1, Math.min(w, 3))); if (w > 2) { R(shade(color, 0.22), x, y, Math.max(1, w >> 2)); R(shade(color, -0.4), x + w - Math.ceil(w / 3), y, Math.ceil(w / 3)); }
  }
}
// A dead, burnt tree. Embers still glow in its bark and at the ends of its branches.
function charred(R: Pen, n: number, cx: number, base: number, s: number) {
  const top = base - 92 * s, lean = n ? -7 : 6, at = (t: number) => ({ x: cx + lean * s * t * t, y: base + (top - base) * t });
  for (const [dx, w] of [[-13, 5], [12, 5], [-6, 4]]) limb(R, CHAR, cx, base - 7 * s, cx + dx * s, base, w * s + 1, 2);
  limb(R, CHAR, cx, base, at(0.5).x, at(0.5).y, 13 * s, 8 * s); limb(R, CHAR, at(0.5).x, at(0.5).y, at(1).x, at(1).y, 8 * s, 2);
  for (const [t, side, long, up] of n ? [[0.38, 1, 30, 20], [0.52, -1, 34, 22], [0.68, 1, 24, 22], [0.8, -1, 17, 15]] : [[0.42, -1, 32, 24], [0.55, 1, 35, 18], [0.7, -1, 21, 20], [0.82, 1, 16, 16]]) {
    const a = at(t), b = { x: a.x + side * long * s, y: a.y - up * s }, m = { x: a.x + side * long * 0.55 * s, y: a.y - up * 0.35 * s };
    limb(R, CHAR, a.x, a.y, m.x, m.y, 6 * s, 4 * s); limb(R, CHAR, m.x, m.y, b.x, b.y, 4 * s, 1); limb(R, CHAR, m.x, m.y, m.x + side * 9 * s, m.y - 17 * s, 3 * s, 1); limb(R, CHAR, m.x, m.y, m.x + side * 13 * s, m.y + 3 * s, 2 * s, 1);
    for (const [x, y] of [[b.x, b.y], [m.x + side * 9 * s, m.y - 17 * s]]) { R(HOT[1], Math.round(x) - 1, Math.round(y), 3, 2); R(HOT[3], Math.round(x), Math.round(y), 1); }
  }
  for (let k = 0; k < 9; k++) { const p = at(0.06 + k * 0.07), x = Math.round(p.x + (hash(k, n, 1) - 0.6) * 6 * s), h = 2 + Math.floor(hash(k, n, 2) * 4); R(HOT[1], x, Math.round(p.y), 1, h); if (k % 2) R(HOT[3], x, Math.round(p.y) + 1, 1, 1); }
}
// Black glass: tall splinters with bright edges.
function shard(R: Pen, color: string, x: number, base: number, high: number, wide: number, lean: number) {
  for (let k = 0; k < high; k++) {
    const t = k / high, w = Math.max(1, Math.round(wide * (t > 0.8 ? (1 - t) * 5 : 1 - t * 0.35))), a = Math.round(x - w / 2 + lean * t), y = Math.round(base - k), rib = Math.max(1, Math.round(w * 0.36));
    R(color, a, y, w); R(shade(color, 0.32), a, y, rib); R(shade(color, -0.45), a + w - Math.max(1, w >> 2), y, Math.max(1, w >> 2)); if (w > 3) R(shade(color, 0.6), a + rib - 1, y, 1);
  }
}
function pillars(R: Pen, cx: number, base: number, s: number) { // six-sided columns of basalt, as cooling lava makes them
  for (const [dx, high, down] of [[-9, 78, 9], [3, 96, 9], [15, 62, 7], [-20, 46, 4], [-3, 58, 3], [10, 40, 1], [22, 26, 2], [-13, 24, 0]]) {
    const w = Math.max(5, Math.round(12 * s)), x = Math.round(cx + dx * s - w / 2), h = Math.round(high * s), y = Math.round(base - down * s - h), tone = shade(BASALT, (hash(dx, 3) - 0.6) * 0.3), third = Math.round(w / 3);
    R(tone, x, y, w, h); R(shade(tone, 0.2), x, y, third, h); R(shade(tone, -0.4), x + w - third, y, third, h);
    R(shade(tone, 0.45), x + 1, y - 2, w - 2, 2); R(shade(tone, 0.32), x, y, w, 2);
    for (let k = 14; k < h - 4; k += 13) R(shade(tone, -0.5), x, y + k + (dx & 3), w);
    R(mix(tone, HOT[1], 0.4), x, Math.round(base - down * s) - 4, w, 4); // the glow of the ground
  }
}
function vent(R: Pen, cx: number, base: number, s: number) { // a small volcano, with lava running down
  const high = Math.round(74 * s);
  for (let k = 0; k < high; k++) {
    const t = k / high, w = Math.round((66 * (1 - t) ** 1.5 + 17) * s + (hash(k >> 2, 7) - 0.5) * 3), x = Math.round(cx - w / 2), y = base - k;
    R(BASALT, x, y, w); R(shade(BASALT, 0.2), x, y, Math.round(w * 0.22)); R(shade(BASALT, -0.35), x + Math.round(w * 0.68), y, w - Math.round(w * 0.68));
    for (let d = 0; d < w; d += 5) if (hash(d, k >> 1, 8) < 0.16) R(shade(BASALT, -0.5), x + d, y, 3);
    for (const [side, from] of [[-0.34, 0], [0.12, 0.25], [0.42, 0.55]]) if (t >= from) {
      const a = Math.round(cx + side * w * 0.5 + Math.sin(k / 5 + side * 9) * 1.6 * s), n = Math.max(2, Math.round((5 - 2 * t) * s));
      R(HOT[0], a - 1, y, n + 2); R(HOT[2], a, y, n); if ((k + 3) % 7 < 4) R(HOT[3], a + (n >> 1), y, 1);
    }
  }
  const w = 17 * s; blob(R, shade(BASALT, -0.5), cx, base - high, w * 0.62, 5 * s); blob(R, HOT[2], cx, base - high, w * 0.46, 3.4 * s); blob(R, HOT[4], cx - 1, base - high, w * 0.24, 1.8 * s);
}
function tall(kind: number, R: Pen, cx: number, base: number, s: number) {
  if (kind < 2) charred(R, kind, cx, base, s);
  else if (kind === 2) { const g = '#4b3d62'; for (const [dx, h, w, lean] of [[-6, 98, 21, 5], [11, 70, 16, 9], [-19, 50, 14, -9], [2, 38, 14, 2], [21, 28, 11, 8], [-11, 20, 11, -3]]) shard(R, g, cx + dx * s, base, h * s, w * s, lean * s); }
  else if (kind === VENT) vent(R, cx, base, s);
  else if (kind === 4) pillars(R, cx, base, s);
  else for (const [dx, h, w, lean] of [[-5, 74, 17, -4], [9, 58, 15, 12], [-17, 44, 13, -14], [18, 30, 11, 13], [1, 32, 13, 1], [-9, 20, 10, -5]]) shard(R, dx % 2 ? '#c93f2c' : '#e0692c', cx + dx * s, base, h * s, w * s, lean * s); // fire crystals
}
const spread = (R: Pen, by: number): Pen => (c, ...at) => { const [r, g, b] = rgb(c); R(mix(g > r && g > b ? '#7a6a74' : c, NIGHT, by), ...at); }; // everything drawn with it is darker
function big(kind: number, size: number) {
  const { R, finish } = pen(TRUNK.w, TRUNK.h);
  tall(kind, R, 48, 128, size);
  for (const [x, y, w] of [[33, 127, 8], [54, 128, 9], [44, 129, 7]]) { R(shade(BASALT, -0.3), x, y, w, 3); R(shade(BASALT, 0.15), x, y, w - 2, 1); }
  return finish(false, NIGHT);
}
// Smaller ones, which stand out in the lava. They get darker further away.
const ISLE = { w: 60, h: 66 };
function isle(n: number, far: number) {
  const { R, finish } = pen(ISLE.w, ISLE.h), D = spread(R, [0.12, 0.4, 0.6][far]);
  blob(R, HOT[2], 30, 60, 23, 4.5); blob(D, shade(BASALT, -0.35), 30, 59, 21, 4.5); blob(D, BASALT, 29, 57, 18, 3.5);
  tall([2, 4, 0, 4, 2, 1][n], D, 30, 58, [0.5, 0.52, 0.56, 0.38, 0.36, 0.5][n]);
  return finish(false, NIGHT);
}
// Rocks along every shore.
function crag(kind: number, size: number) {
  const w = 15 + size * 8, h = 13 + size * 5, { R, finish } = pen(w, h), g = [BASALT, '#4c4049', '#64504f', '#514358'][kind], cx = w / 2, cy = h / 2 + 1;
  blob(R, shade(g, -0.45), cx, cy + 1, w * 0.46, h * 0.42); blob(R, g, cx - 1, cy - 1, w * 0.4, h * 0.34); blob(R, shade(g, 0.24), cx - w * 0.14, cy - h * 0.16, w * 0.2, h * 0.14);
  R(shade(g, 0.5), Math.round(cx - w * 0.25), Math.round(cy - h * 0.26), Math.round(w * 0.2));
  if (kind === 1 || kind === 3) for (let k = 0; k < 4 + size * 2; k++) { const x = Math.round(cx - 1 + k * 1.3), y = Math.round(cy - 2 + (k % 3)); R(HOT[1], x, y, 2, 1); if (k % 2) R(HOT[3], x, y, 1); }
  else R(shade(g, -0.4), Math.round(cx + 1), Math.round(cy - 2), 1, 4);
  return finish(false, NIGHT);
}
function cinder() { // a boulder that is still hot inside
  const { R, finish } = pen(THING.w, THING.h), g = '#54434b';
  blob(R, shade(g, -0.45), 18, 23, 16, 13.5); blob(R, g, 16, 20, 14, 11.5); blob(R, shade(g, 0.24), 12, 15, 8, 5.5); R(shade(g, 0.5), 8, 12, 6, 1);
  // One jagged crack from the top left to the bottom right, with a short branch.
  for (const [x, y] of [[8, 16], [10, 17], [12, 17], [13, 19], [15, 20], [17, 20], [18, 22], [20, 23], [22, 23], [23, 25], [25, 26], [27, 26], [16, 22], [15, 24], [14, 26], [12, 27]]) { R(HOT[1], x, y, 3, 3); R(HOT[3], x + 1, y + 1, 2, 1); }
  R(mix(g, HOT[1], 0.5), 7, 34, 20, 2);
  return finish(false, NIGHT);
}
function stub() { // broken columns of basalt
  const { R, finish } = pen(THING.w, THING.h);
  for (const [x, y, h] of [[9, 7, 24], [18, 11, 21], [3, 17, 17], [24, 19, 15], [12, 20, 16]]) {
    const g = shade(BASALT, (hash(x, y) - 0.5) * 0.25);
    R(g, x, y, 10, h); R(shade(g, 0.2), x, y, 3, h); R(shade(g, -0.4), x + 7, y, 3, h); R(shade(g, 0.45), x + 1, y - 2, 8, 3); R(shade(g, -0.5), x, y + 9, 10, 1);
  }
  return finish(false, NIGHT);
}
function ashes() { // what is left of a plant
  const { R, finish } = pen(32, 32);
  for (const [x, h] of [[9, 4], [13, 7], [17, 5], [21, 6]]) { R('#3a2a2e', x, 25 - h, 2, h); R(HOT[2], x, 25 - h, 2, 1); }
  for (const [x, y, w] of [[6, 24, 6], [11, 26, 8], [18, 25, 7]]) { R('#7d7076', x, y, w, 2); R('#a3969a', x, y, w - 3, 1); }
  return finish(false, NIGHT);
}
// The ruins are of the same castle, but burnt black, with fire behind the windows.
function ruin(long: number, n: number) {
  const w = long * TILE, { R, finish } = pen(w, RUIN.h), D = spread(R, 0.5), base = RUIN.h - 3;
  masonry(D, 1, w - 2, base, x => 36 + Math.floor(hash(Math.min(Math.floor(x / 10), Math.floor(w / 10) - 1), n, 11) * 4) * 7, n);
  for (let k = 0; k < long * 2; k++) { const x = 5 + k * 15; for (let y = 0; y < 14; y++) if (hash(y, k, n) < 0.7) R(y > 9 ? HOT[2] : HOT[1], x + Math.round(Math.sin(y / 2 + n + k) * 2), base - y, 2, 1); } // hot cracks near the ground
  return finish(false, NIGHT);
}
function column(n: number) {
  const { R, finish } = pen(TILE, RUIN.h), base = RUIN.h - 3, h = [58, 46, 34, 52][n], g = '#5b4d58';
  R(shade(g, -0.2), 3, base - 6, 26, 7); R(shade(g, 0.25), 3, base - 7, 26, 2);
  for (let x = 7; x < 25; x++) { const top = base - h + Math.floor((x - 7) / 4) * (n % 2 ? 2 : -2), groove = (x - 7) % 4 === 3; R(shade(g, 0.3 - (x - 7) * 0.038 - (groove ? 0.18 : 0)), x, top, 1, base - 7 - top); R(shade(g, 0.5), x, top, 1, 3); }
  for (let y = 8; y < h * 0.7; y++) R(y % 5 ? HOT[1] : HOT[3], 14 + Math.round(Math.sin(y / 3 + n) * 3), base - y, 2);
  if (n === 0) { R('#2c2028', 5, base - h - 9, 22, 9); R(shade(g, 0.35), 4, base - h - 9, 24, 2); blob(R, HOT[1], 16, base - h - 12, 8, 6); blob(R, HOT[2], 16, base - h - 11, 6, 4); blob(R, HOT[4], 16, base - h - 10, 3, 2.5); } // a bowl of fire
  return finish(false, NIGHT);
}
const FACE = 76;
function face(kind: number) {
  const { R, finish } = pen(TILE, FACE), D = spread(R, 0.5), base = FACE - 1;
  masonry(D, 0, TILE, base, x => (kind === 3 ? 30 + Math.floor(x / 11) * 8 : x % 32 < 16 ? 72 : 60), 40 + kind, 4);
  if (kind === 1) { [2, 4, 6, 8, 10, 10, 12, 12].forEach((n, i) => R(HOT[i > 4 ? 2 : 1], 16 - n / 2, 28 + i, n)); R(HOT[2], 10, 36, 12, 16); R(HOT[3], 11, 43, 10, 9); R(HOT[4], 13, 48, 6, 4); R('#2c1a20', 15, 30, 2, 22); R('#2c1a20', 10, 41, 12, 1); }
  if (kind === 2) { R('#2c1a20', 7, 22, 18, 2); R('#6e1f22', 9, 24, 14, 24); R('#8f2f2a', 9, 24, 3, 22); R('#f0a83a', 14, 29, 4, 9); R('#f0a83a', 12, 32, 8, 3); for (const [x, n] of [[9, 7], [12, 3], [15, 9], [19, 5]]) R('#6e1f22', x, 48, 3, n); }
  for (let x = 0; x < TILE; x++) if (hash(x >> 1, kind, 9) < 0.6) R(mix('#4a2a2a', HOT[1], hash(x, kind) * 0.6), x, base - 3, 1, 4);
  return finish(false, NIGHT);
}
// Small things on the ground: coals, a skull, bones, pebbles, and a little fire crystal.
function litter(kind: number) {
  const { R, finish } = pen(18, 16), bone = '#d9c8b4';
  if (kind === 0) for (const [x, y] of [[2, 8], [7, 5], [10, 10]]) { R('#3a2a2e', x, y, 6, 4); R(HOT[1], x + 1, y + 1, 4, 2); R(HOT[3], x + 2, y + 1, 2, 1); }
  else if (kind === 1) { R(bone, 4, 3, 9, 6); R(bone, 6, 9, 6, 3); R(shade(bone, -0.3), 11, 4, 2, 5); R(NIGHT, 5, 5, 2, 3); R(NIGHT, 9, 5, 2, 3); R(NIGHT, 7, 10, 1, 2); R(NIGHT, 10, 10, 1, 2); }
  else if (kind === 2) { for (const y of [5, 8, 11]) R(bone, 4, y, 9 - (y >> 2), 1); R(shade(bone, -0.2), 8, 3, 2, 10); }
  else if (kind === 3) for (const [x, y, w] of [[2, 8, 6], [9, 5, 4], [11, 10, 5]]) { R('#6d5d66', x, y, w, 3); R('#948089', x, y, w - 1, 1); }
  else { shard(R, '#e0692c', 7, 13, 11, 5, -2); shard(R, '#c93f2c', 11, 13, 7, 4, 3); }
  return finish(false, NIGHT);
}

let isles: Picture[][] = [], crags: Picture[][] = [], faces: Picture[] = [], litters: Picture[] = [];
// Draws the parts that every volcano is made of. Call it once, before volcano().
export function growVolcano(): Record<string, Picture> {
  isles = [0, 1, 2, 3, 4, 5].map(n => [0, 1, 2].map(far => isle(n, far)));
  crags = [0, 1, 2, 3].map(kind => [0, 1, 2].map(size => crag(kind, size)));
  faces = [0, 1, 2, 3].map(face); litters = [0, 1, 2, 3, 4].map(litter);
  const plants = [0, 1, 2].map(k => [`scorch-${k}`, shrub(k, ['#b8452c', '#8a3f6e', '#a8642c'], '#ffc94a', '#2a0f16')]);
  const ruined = Array.from({ length: LOOKS }, (_, n) => [[`burnt-column-${n}`, column(n)], ...[1, 2, 3].map(long => [`burnt${long}-${n}`, ruin(long, n)])]).flat();
  const grown = Array.from({ length: KINDS }, (_, n) => SIZES.map((size, k) => [`tree-v${n}-${k}`, big(n, size)])).flat();
  return { ...Object.fromEntries([...plants, ...ruined, ...grown]), cinder: cinder(), basalt: stub(), ashes: ashes(), ...lava() };
}

// The moving lava: a glow, and over it the dark plates of its crust. Both repeat without a seam, and drift apart, so the cracks shimmer.
export const LAVA = 256;
function lava() {
  const { c: glow, x } = canvas(LAVA, LAVA), { c: crust, x: y } = canvas(LAVA, LAVA), CELL = 32, N = LAVA / CELL;
  for (let j = 0; j < LAVA; j += 2) for (let i = 0; i < LAVA; i += 2) {
    const n = hills(i, j, 32, 61, 8) * 0.6 + hills(i, j, 16, 62, 16) * 0.4;
    x.fillStyle = HOT[n > 0.68 ? 4 : n > 0.54 ? 3 : n > 0.34 ? 2 : 1]; x.fillRect(i, j, 2, 2);
    let near = 1e9, next = 1e9, id = 0; // the closest middle of a plate, and the one after it
    const u = i + (hills(i, j, 16, 63, 16) - 0.5) * 14, v = j + (hills(i, j, 16, 64, 16) - 0.5) * 14, a = Math.floor(u / CELL), b = Math.floor(v / CELL);
    for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) {
      const s = (p + N) % N, t = (q + N) % N, d = Math.hypot((p + 0.15 + 0.7 * hash(s, t, 65)) * CELL - u, (q + 0.15 + 0.7 * hash(s, t, 66)) * CELL - v);
      if (d < near) { next = near; near = d; id = hash(s, t, 67); } else if (d < next) next = d;
    }
    const edge = next - near;
    if (id < 0.2 || edge < 4 + id * 3) continue; // open lava, or a crack
    y.fillStyle = edge < 7 + id * 3 ? '#9c3216' : edge < 11 + id * 3 ? '#6a2219' : id > 0.6 ? '#4c1c1c' : '#56211d'; y.fillRect(i, j, 2, 2);
  }
  return { 'lava-glow': glow, 'lava-crust': crust };
}

// As forest() does. boils: where lava bubbles. vents: the mouths that smoke. Both in world pixels.
export function volcano(map: readonly string[], ruins: readonly Room[] = []) {
  const wide = map[0].length, high = map.length;
  const floor = (i: number, j: number) => { const t = map[j]?.[i]; return !!t && t !== '#'; };
  const reach = (from: (i: number, j: number) => boolean) => { // how many tiles each one is from the nearest of these
    const far: number[][] = map.map((row, j) => [...row].map((_, i) => (from(i, j) ? 0 : 99))), todo = far.flatMap((row, j) => row.flatMap((n, i) => (n ? [] : [[i, j]])));
    for (const [i, j] of todo) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (far[j + b]?.[i + a] === 99) { far[j + b][i + a] = far[j][i] + 1; todo.push([i + a, j + b]); }
    return far;
  };
  const stands = (ch?: string) => ch === 'o' || ch === 'r' || ch === 't';
  const castle = (i: number, j: number, more = 0) => ruins.some(r => i >= r.x - more && i < r.x + r.w + more && j >= r.y - more && j < r.y + r.h + more);
  const faced = (i: number, j: number) => map[j]?.[i] === '#' && floor(i, j + 1) && castle(i, j + 1, 1) && !floor(i, j - 1) && !floor(i, j - 2);
  const outside = reach(floor);
  const smooth = (px: number, py: number, value: (i: number, j: number) => number) => { // between the middles of tiles
    const u = px / TILE - 0.5, v = py / TILE - 0.5, a = Math.floor(u), b = Math.floor(v);
    return (value(a, b) * (a + 1 - u) + value(a + 1, b) * (u - a)) * (b + 1 - v) + (value(a, b + 1) * (a + 1 - u) + value(a + 1, b + 1) * (u - a)) * (v - b);
  };
  const pool = (i: number, j: number) => +(map[j]?.[i] === 'l'), away = (i: number, j: number) => outside[j]?.[i] ?? 6;
  const ROCK = ['#3f343d', '#493c45', '#54464e', '#605158'].map(rgb), ASH = ['#5d4a49', '#6a5552', '#77615b'].map(rgb), RUST = ['#5a3532', '#663c36'].map(rgb), SLABS = ['#4b434e', '#554c57', '#605661'].map(rgb);
  const CLIFF = ['#35262e', '#3a272c', '#5a2a22', '#9c3f1c'].map(rgb), RIM = rgb('#2c1c24'), [, CRACK, , SHORE] = HOT.map(rgb), SEA = rgb('#1a0c12');

  function* piece(left: number, top: number) {
    const { c: ground, x } = canvas(PIECE * TILE, PIECE * TILE), { c: front, x: fx } = canvas(PIECE * TILE, PIECE * TILE);
    const ox = left * PIECE * TILE, oy = top * PIECE * TILE;
    function* tiles(more: number, rows: number, visit: (ch: string, i: number, j: number) => void) {
      for (let j = Math.max(0, top * PIECE - more), n = 1; j < Math.min(high, (top + 1) * PIECE + more); j++, n++) {
        for (let i = Math.max(0, left * PIECE - more); i < Math.min(wide, (left + 1) * PIECE + more); i++) visit(map[j][i], i, j);
        if (n % rows === 0) yield;
      }
    }
    x.translate(-ox, -oy); fx.translate(-ox, -oy);
    const wall = (px: number, py: number) => solid(map, (px + 0.5) / DETAIL, (py + 0.5) / DETAIL) && !stands(map[Math.floor(py / TILE)]?.[Math.floor(px / TILE)]);
    const stone = (px: number, py: number) => map[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] === 'r';
    yield* tiles(0, 2, (ch, i, j) => {
      const X = i * TILE, Y = j * TILE, picture = x.createImageData(TILE, TILE), sea = outside[j][i] > 1, step = sea ? 4 : 1, paved = !sea && castle(i, j);
      const pools = !sea && [-1, 0, 1].some(b => [-1, 0, 1].some(a => pool(i + a, j + b)));
      for (let q = 0; q < TILE; q += step) for (let p = 0; p < TILE; p += step) {
        const px = X + p, py = Y + q;
        let color = SEA, alpha = 255, warm = 0; // warm: the share of light from lava
        const bent = sea ? 0 : Math.round((hills(px, py, 7, 7) - 0.5) * 7), a = px + bent, b = py + bent;
        if (sea || wall(a, b)) { // the sea is darker further out, so the floor stands out
          const drop = sea ? -1 : [4, 9, 14, 18].findIndex(n => !wall(a, b - n));
          if (drop >= 0) color = CLIFF[drop];
          else if (!sea && (!wall(a, b + 5) || !wall(a - 5, b) || !wall(a + 5, b))) color = RIM;
          else alpha = 255 * Math.min(0.78, Math.max(0, 0.12 + (smooth(px, py, away) - 0.8) * 0.2 + (hash(px >> 2, py >> 2) - 0.5) * 0.04));
        } else {
          const melted = pools ? smooth(px, py, pool) + (hills(px, py, 9, 34) - 0.5) * 0.18 : 0, speck = hash(px >> 1, py, 2);
          if (melted > 0.5) { if (melted < 0.57) color = SHORE; else alpha = 0; }
          else if (melted > 0.4) color = RIM;
          else {
            const n = hills(px, py, 34, 5) * 2.4 + hills(px, py, 9, 6) * 0.9 + (speck > 0.92 ? 1 : 0), dust = hills(px, py, 80, 4) * 0.7 + hills(px, py, 20, 10) * 0.3, vein = Math.abs(hills(px, py, 30, 31) * 0.7 + hills(px, py, 11, 32) * 0.3 - 0.5), hot = hills(px, py, 90, 33);
            color = dust > 0.58 ? ASH[speck > 0.93 ? 2 : speck < 0.07 || dust < 0.6 ? 0 : 1] : dust < 0.3 ? RUST[+(speck > 0.5)] : ROCK[Math.max(0, Math.min(3, Math.floor(n)))];
            if (paved && hills(px, py, 46, 14) * 0.75 + hills(px, py, 11, 15) * 0.25 > 0.43) {
              const row = Math.floor(py / 14), along = px + (row % 2) * 11, slab = hash(Math.floor(along / 22), row, 16);
              if (slab > 0.12) color = py % 14 === 0 || along % 22 === 0 ? ROCK[0] : SLABS[(slab > 0.6 ? 1 : 0) + (py % 14 === 1 ? 1 : 0)];
            } else if (vein < 0.011) color = hot > 0.56 ? (vein < 0.005 ? SHORE : CRACK) : RIM;
            else if (vein < 0.03 && hot > 0.56) warm = 0.3;
            const near = wall(px, py + 5) || wall(px + 4, py) || wall(px - 4, py) ? 0.24 : wall(px, py + 11) || wall(px + 9, py) || wall(px - 9, py) ? 0.12 : 0;
            warm = Math.max(warm, near, Math.min(0.42, melted));
            if (stone(px - 7, py) || stone(px, py - 5)) color = color.map(v => v * 0.68);
          }
        }
        for (let n = 0; n < step; n++) for (let m = 0; m < step; m++) {
          const k = ((q + n) * TILE + p + m) * 4;
          for (let t = 0; t < 3; t++) picture.data[k + t] = color[t] * (1 - warm) + CRACK[t] * warm;
          picture.data[k + 3] = alpha;
        }
      }
      x.putImageData(picture, X - ox, Y - oy); // this ignores translate
      if (ch !== '.') return;
      for (let k = 0; k < 3; k++) { // dry grass and sparks
        const a = X + Math.floor(hash(i, j, k + 20) * 27), b = Y + 4 + Math.floor(hash(i, j, k + 30) * 24), kind = hash(i, j, k + 40);
        if (kind < 0.2) for (const [dx, h] of [[0, 3], [2, 6], [4, 4]]) { x.fillStyle = dx === 2 ? '#a3703f' : '#6e4433'; x.fillRect(a + dx, b - h, 1, h); }
        else if (kind < 0.3) { x.fillStyle = HOT[1]; x.fillRect(a, b, 2, 2); x.fillStyle = HOT[3]; x.fillRect(a, b, 1, 1); }
      }
      if (hash(i, j, 50) < 0.07) x.drawImage(litters[Math.floor(hash(i, j, 51) * litters.length)], X + Math.floor(hash(i, j, 52) * 14), Y + Math.floor(hash(i, j, 53) * 16));
    });

    yield* tiles(2, 10, (ch, i, j) => { // light around the hot tall things, shade under the others
      if (ch !== 't') return;
      const hot = [VENT, 5].includes(kindAt(i, j)), cx = (i + 0.55) * TILE, cy = (j + 0.65) * TILE, soft = x.createRadialGradient(cx, cy, 6, cx, cy, 60), c = hot ? '255, 120, 40' : '20, 8, 16';
      soft.addColorStop(0, `rgba(${c}, ${hot ? 0.42 : 0.5})`); soft.addColorStop(0.5, `rgba(${c}, 0.16)`); soft.addColorStop(1, `rgba(${c}, 0)`);
      x.fillStyle = soft; x.fillRect(cx - 60, cy - 60, 120, 120);
    });
    yield* tiles(2, 10, (ch, i, j) => { // rocks out in the lava, never where they would cover the floor above
      if (ch !== '#' || [-1, 0, 1].some(a => floor(i + a, j - 1)) || outside[j][i] < 2 || hash(i, j, 60) > 0.17) return;
      x.drawImage(isles[Math.floor(hash(i, j, 62) * isles.length)][Math.min(2, outside[j][i] - 2)], Math.round((i + 0.5) * TILE - ISLE.w / 2 + (hash(i, j, 63) - 0.5) * 14), (j + 1) * TILE - ISLE.h - Math.floor(hash(i, j, 64) * 8));
    });
    yield* tiles(3, 10, (_, i, j) => { if (faced(i, j) && hash(i, j, 65) > 0.08) x.drawImage(faces[Math.floor(hash(i, j, 66) * faces.length)], i * TILE, (j + 1) * TILE - FACE); });

    const plant = (to: CanvasRenderingContext2D, px: number, py: number, n: number) => {
      const a = Math.round(px), b = Math.round(py), pick = hash(a, b, n), p = crags[Math.floor(hills(a, b, 70, 75) * 2 + hash(a, b, n + 3) * 2.4) % 4][pick < 0.4 ? 0 : pick < 0.8 ? 1 : 2];
      to.drawImage(p, Math.round(px - p.width / 2 + (hash(a, b, n + 1) - 0.5) * 9), Math.round(py - p.height / 2 + (hash(a, b, n + 2) - 0.5) * 6));
    };
    yield* tiles(2, 10, (ch, i, j) => {
      const X = i * TILE, Y = j * TILE, open = (t?: string) => t === '.' || stands(t);
      if (ch === '#') for (const k of [6, 22]) { // with gaps, so the lava shows
        if (open(map[j + 1]?.[i]) && !faced(i, j) && hash(i, k, j) < 0.8) plant(x, X + k, Y + TILE - 7, 70);
        if (map[j][i + 1] === '.' && hash(i, k, j + 1) < 0.75) plant(x, X + TILE - 7, Y + k, 71);
        if (map[j][i - 1] === '.' && hash(i, k, j + 2) < 0.75) plant(x, X + 7, Y + k, 72);
        if (map[j - 1]?.[i] === '.' && hash(i, k, j + 3) < 0.6) plant(fx, X + k, Y + 5, 73);
      }
      if (ch >= '1' && ch <= '4') for (const k of [5, 16, 27]) {
        const [px, py, to] = ch === '1' ? [k - 5, 32 - k - 5, x] as const : ch === '2' ? [k + 5, k - 5, x] as const : ch === '3' ? [k - 4, k + 4, fx] as const : [k + 4, 32 - k + 4, fx] as const;
        plant(to, X + px, Y + py, 74);
      }
    });
    return { ground, front };
  }

  const kindAt = (i: number, j: number) => Math.floor((hills(i, j, 7, 82) * 1.5 + hash(i, j, 83) * 0.7) * KINDS) % KINDS;
  const vents: { x: number; y: number }[] = [], boils: { x: number; y: number; n: number }[] = [];
  const things = map.flatMap((row, j) => [...row].flatMap((ch, i) => {
    const x = (i + 0.5) * T, y = (j + 0.5) * T;
    if ((ch === 'l' && hash(i, j, 87) < 0.6) || (ch === '#' && outside[j][i] >= 2 && outside[j][i] < 6 && hash(i, j, 87) < 0.22)) boils.push({ x: x + (hash(i, j, 88) - 0.5) * 6, y: y + (hash(i, j, 89) - 0.5) * 6, n: hash(i, j, 90) });
    if (ch === 'o') return [{ x, y, look: hash(i, j, 80) < 0.5 ? 'cinder' : 'basalt', foot: THING.y / THING.h }];
    if (ch === 't') {
      const kind = kindAt(i, j), big = hash(i, j, 84), size = big < 0.45 ? 0 : big < 0.8 ? 1 : 2, at = { x: x + Math.round((hash(i, j, 85) - 0.5) * 8), y: y + Math.round((hash(i, j, 86) - 0.5) * 6) };
      if (kind === VENT) vents.push({ x: at.x, y: at.y + (12 - 74 * SIZES[size]) / DETAIL });
      return [{ ...at, look: `tree-v${kind}-${size}`, foot: TRUNK.y / TRUNK.h }];
    }
    if (ch !== 'r' || row[i - 1] === 'r') return [];
    let long = 1;
    while (row[i + long] === 'r') long++;
    const alone = long === 1 && map[j - 1][i] !== 'r' && map[j + 1][i] !== 'r';
    return [{ x: (i + long / 2) * T, y, look: `${alone ? 'burnt-column' : `burnt${long}`}-${Math.floor(hash(i, j, 81) * LOOKS)}`, foot: RUIN.y / RUIN.h }];
  }));
  return { piece, things, boils, vents };
}

// Embers that rise and flakes of ash that fall, near a point. Each has its own corner, as fireflies do.
export function embers(cx: number, cy: number, w: number, h: number, time: number) {
  const SIZE = 34, all: { x: number; y: number; glow: number; ash: boolean }[] = [];
  for (let j = Math.floor(cy / SIZE) - 1; j <= (cy + h) / SIZE + 1; j++) for (let i = Math.floor(cx / SIZE) - 1; i <= (cx + w) / SIZE + 1; i++) {
    const n = hash(i, j, 95), ash = n < 0.35, t = (time / (ash ? 7000 : 3600) + n * 9) % 1;
    all.push({ x: (i + hash(i, j, 96)) * SIZE + Math.sin(t * 7 + n * 20) * 6, y: (j + hash(i, j, 97)) * SIZE + (ash ? t - 0.5 : 0.5 - t) * 60, glow: Math.sin(t * Math.PI), ash });
  }
  return all;
}
