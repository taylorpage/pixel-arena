// The forest: how dungeons look. Drawn from the dungeon alone, so the same one always looks the same. Its kinds of forest are in biomes.ts.
import type { Room } from '../shared/dungeon.js';
import { T, solid } from '../shared/rules.js';
import { DETAIL, blob, canvas, pen, shade } from './art.js';
import { BIOMES, type Sections } from './biomes.js';
import { hash, hills } from './noise.js';
import { THING, lying, standing } from './scenery.js';
export { hash, hills };

const TILE = T * DETAIL;
type Picture = HTMLCanvasElement;
type Pen = ReturnType<typeof pen>['R'];

const rgb = (color: string) => [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
export const GRASS = BIOMES[0].grass, DIRT = BIOMES[0].dirt, DEEP = rgb('#12241f');

// A leafy ball: dark below, light at the top left, with loose leaves over it.
export function leaves(R: Pen, g: string, cx: number, cy: number, rx: number, ry: number, n: number) {
  blob(R, shade(g, -0.35), cx, cy, rx, ry);
  blob(R, g, cx - 1, cy - ry * 0.16, rx * 0.88, ry * 0.8);
  blob(R, shade(g, 0.16), cx - rx * 0.24, cy - ry * 0.36, rx * 0.5, ry * 0.42);
  for (let k = 0; k < rx * ry * 0.16; k++) {
    const a = hash(k, n) * 6.28, d = Math.sqrt(hash(k, n, 1)) * 0.85, low = Math.sin(a) * d;
    R(shade(g, low > 0.25 ? -0.18 : low < -0.25 ? 0.32 : k % 2 ? 0.12 : -0.2), Math.round(cx + Math.cos(a) * d * rx), Math.round(cy + low * ry), 2, 1);
  }
}

// Deeper in the forest, colors sink into the dark green of the ground there.
const dusk = (color: string, far: number) => '#' + [0x12, 0x24, 0x1f].map((to, k) => Math.round(parseInt(color.slice(1 + k * 2, 3 + k * 2), 16) * (1 - far) + to * far).toString(16).padStart(2, '0')).join('');
// The pine forest has six kinds, all in dark greens so that together they look like one forest: a spruce, a slim one, a wide fir with drooping
// branches, a tall one with a bare trunk, a bluish one, and an old one with gaps, dead branches and moss.
// The other biomes have four kinds each, also in colors that go together. BIOMES says which grow where.
// high and wide: in pixels of the art. bare: the share of its height without branches. droop: how far the tips hang. gaps: the share of branches missing.
const PINES = [
  { green: '#2f6b47', bark: '#5e4436', high: 116, wide: 64, bare: 0.1, droop: 6, gaps: 0.04 },
  { green: '#275c47', bark: '#523c33', high: 122, wide: 42, bare: 0.08, droop: 5, gaps: 0.03 },
  { green: '#3b7544', bark: '#5e4436', high: 104, wide: 80, bare: 0.1, droop: 11, gaps: 0.05 },
  { green: '#3f7446', bark: '#74503a', high: 122, wide: 60, bare: 0.42, droop: 3, gaps: 0.16 },
  { green: '#33695c', bark: '#554239', high: 108, wide: 58, bare: 0.09, droop: 7, gaps: 0.04 },
  { green: '#4a6b40', bark: '#665a4c', high: 116, wide: 56, bare: 0.2, droop: 8, gaps: 0.34 },
  // The mossy hollow: mostly old ones, with moss.
  { green: '#55783a', bark: '#5f5a44', high: 116, wide: 60, bare: 0.2, droop: 9, gaps: 0.33 },
  { green: '#466c3a', bark: '#57503e', high: 106, wide: 82, bare: 0.1, droop: 13, gaps: 0.05 },
  { green: '#62803c', bark: '#665a4c', high: 108, wide: 54, bare: 0.24, droop: 8, gaps: 0.36 },
  { green: '#3f6840', bark: '#5a4f40', high: 118, wide: 62, bare: 0.1, droop: 8, gaps: 0.05 },
  // The cold wood: slim, dense and blue.
  { green: '#2f6470', bark: '#4c4549', high: 122, wide: 44, bare: 0.08, droop: 6, gaps: 0.03 },
  { green: '#3b7078', bark: '#554b4e', high: 112, wide: 60, bare: 0.1, droop: 9, gaps: 0.04 },
  { green: '#2c5868', bark: '#4c4549', high: 120, wide: 52, bare: 0.08, droop: 7, gaps: 0.04 },
  { green: '#4a7c7c', bark: '#5d5356', high: 104, wide: 48, bare: 0.09, droop: 5, gaps: 0.05 },
  // Larches: airy, with tall bare trunks.
  { green: '#8f7f35', bark: '#74503a', high: 122, wide: 60, bare: 0.36, droop: 3, gaps: 0.14 },
  { green: '#a07a34', bark: '#6b4836', high: 114, wide: 58, bare: 0.14, droop: 6, gaps: 0.1 },
  { green: '#6f7438', bark: '#74503a', high: 118, wide: 54, bare: 0.12, droop: 5, gaps: 0.08 },
  { green: '#7e7a38', bark: '#665040', high: 106, wide: 68, bare: 0.12, droop: 8, gaps: 0.1 },
];
export const SIZES = [1, 0.84, 0.66];
// Toward the dark of the forest below 0, toward sunlight above.
const lit = (color: string, by: number) => { const to = by < 0 ? [0x0c, 0x22, 0x1e] : [0xb8, 0xcf, 0x70], k = Math.abs(by); return '#' + to.map((t, n) => Math.round(parseInt(color.slice(1 + n * 2, 3 + n * 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join(''); };
// Tufts of needles in rows, from the lowest branches to the top, so that each row hangs over the one below it.
function pine(R: Pen, kind: number, cx: number, base: number, size: number, far = 0) {
  const P = PINES[kind], g = dusk(P.green, far), bark = dusk(P.bark, far), high = P.high * size, half = (P.wide * size) / 2, low = base - high * P.bare - 4, top = base - high;
  const w = Math.max(3, Math.round(11 * size)), x0 = cx - (w >> 1), trunk = P.bare > 0.3 || P.gaps > 0.3 ? top + high * 0.2 : low - 12;
  for (let y = Math.round(trunk); y < base; y++) {
    const thin = Math.round((1 - (y - top) / high) * w * 0.4), a = x0 + (thin >> 1), n = w - thin, notch = hash(y >> 2, kind, 21) < 0.4;
    R(bark, a, y, n); R(lit(bark, 0.18), a, y, Math.max(1, n >> 2)); R(lit(bark, -0.45), a + n - Math.ceil(n / 3), y, Math.ceil(n / 3)); if (notch) R(lit(bark, -0.35), a + (n >> 1) - 1, y, 1);
  }
  for (const [a, n] of [[x0 - 2, 4], [x0 + w - 2, 4]]) { R(lit(bark, -0.2), a, base - 3, n, 2); R(lit(bark, -0.35), a - (a < cx ? 1 : -1), base - 1, n); } // roots
  if (P.gaps > 0.3) for (const [at, side] of [[0.24, 1], [0.36, -1], [0.55, 1], [0.7, -1]]) for (let k = 0; k < half * 0.75; k++) R(lit(bark, -0.1), cx + side * k, Math.round(base - high * at - k * 0.3), 1, 2); // dead branches
  const rows = Math.max(5, Math.round((low - top) / 6));
  for (let l = 0; l < rows; l++) {
    const t = l / (rows - 1), y = low - t * (low - top - 7), crown = P.bare > 0.3 ? Math.sin(Math.PI * (0.22 + t * 0.74)) : (1 - t) ** 0.85;
    const reach = Math.max(1.5, half * crown * (0.8 + 0.3 * hash(l, kind, 22))), step = Math.max(2.5, 4 * size);
    if (P.gaps < 0.3) R(lit(g, -0.55), Math.round(cx - reach * 0.7), Math.round(y - 3), Math.round(reach * 1.4), 6); // the dark inside
    for (let side = reach; side > -step; side -= step) for (const d of side > 0 ? [-side, side] : [0]) { // from the tips inward
      const n = hash(Math.round(d * 3), l, kind + 23), out = Math.abs(d) / reach;
      if (n < P.gaps) continue;
      const px = Math.round(cx + d + (n - 0.5) * 2), py = Math.round(y + P.droop * size * out ** 1.6 + (hash(Math.round(d), l, 24) - 0.5) * 3);
      const light = (-d / reach) * 0.17 + (t - 0.45) * 0.16 + (Math.floor(n * 4) / 4 - 0.4) * 0.16, lean = Math.sign(Math.round(d / 3));
      const tuft = size > 0.6 ? [2, 4, 6, 6, 4, 3, 1] : [2, 4, 4, 2, 1];
      tuft.forEach((tw, k) => R(lit(g, k < 2 ? light + 0.2 : k < tuft.length - 3 ? light : light - 0.36), px - (tw >> 1) + Math.round(lean * k * 0.4), py - 3 + k, tw));
    }
  }
  R(lit(g, 0.1), cx - 1, Math.round(top), 2, 5); R(lit(g, 0.25), cx - 1, Math.round(top), 1, 4);
  if (P.gaps > 0.3) for (let k = 0; k < 9; k++) { const d = (hash(k, 25) - 0.5) * half * 1.5, y = Math.round(low - hash(k, 26) * high * 0.5 + 5), n = 4 + Math.floor(hash(k, 27) * 8); R(dusk('#7d9468', far), Math.round(cx + d), y, 1, n); R(dusk('#94a97c', far), Math.round(cx + d) + 1, y, 1, n >> 1); } // moss
}

export const TREE = { w: 52, h: 62 };
// far: how deep in the forest it stands, from 0. Deeper trees are darker, so the clearings stand out.
function tree(kind: number, far: number) {
  const { R, finish } = pen(TREE.w, TREE.h);
  pine(R, kind, 26, 60, 56 / PINES[kind].high, far);
  return finish(false, dusk('#14302a', far));
}

// What grows along the edges, in several sizes so that no two stretches look alike.
function bush(kind: number, size: number, green: string) {
  const w = 14 + size * 8, h = 13 + size * 5, { R, finish } = pen(w, h), g = shade(green, -0.08), cx = w / 2, cy = h / 2;
  if (size) { leaves(R, g, cx - w * 0.23, cy + h * 0.1, w * 0.25, h * 0.36, kind); leaves(R, g, cx + w * 0.23, cy + h * 0.12, w * 0.25, h * 0.34, kind + 5); }
  leaves(R, g, cx, cy, size ? w * 0.33 : w * 0.45, h * 0.44, kind + 9);
  for (let k = 0; k < size * 3; k++) {
    const x = Math.round(w * (0.2 + 0.55 * hash(k, kind, 7))), y = Math.round(h * (0.25 + 0.45 * hash(k, kind, 8)));
    if (kind === 1) { R('#d8483c', x, y, 2, 2); R('#ffb0a0', x, y, 1, 1); }
    if (kind === 2) { R('#f6e9dc', x, y, 3, 1); R('#f6e9dc', x + 1, y - 1, 1, 3); R('#f8e26a', x + 1, y, 1, 1); }
  }
  return finish(false, '#14302a');
}
function rock() {
  const { R, finish } = pen(24, 18), g = '#8b8794';
  blob(R, shade(g, -0.4), 12, 10, 11, 7.5); blob(R, g, 10, 8.5, 9, 6); blob(R, shade(g, 0.3), 8, 6, 5, 3); blob(R, '#5c9a4c', 15, 5, 5, 2.5); R('#86c060', 12, 3, 5, 1);
  return finish();
}
function log() {
  const { R, finish } = pen(40, 18), bark = '#7a5038', wood = '#d9a877';
  R(bark, 5, 4, 32, 11); R(shade(bark, 0.2), 6, 5, 30, 2); R(shade(bark, -0.35), 5, 12, 32, 3); R(shade(bark, -0.25), 14, 8, 9, 1); R(shade(bark, -0.25), 26, 10, 7, 1);
  blob(R, wood, 6, 9.5, 4, 5.5); blob(R, shade(wood, -0.25), 6, 9.5, 2, 3); R('#5c9a4c', 16, 3, 13, 3); R('#86c060', 17, 2, 9, 2); R('#5c9a4c', 20, 6, 2, 3);
  return finish();
}
function toadstools() {
  const { R, finish } = pen(26, 24);
  for (const [x, y, w] of [[2, 11, 11], [9, 3, 15]]) {
    R('#f3e3c3', x + (w >> 1) - 1, y + 6, 4, 22 - y - 6); R('#cbb994', x + (w >> 1) + 2, y + 6, 1, 22 - y - 6);
    blob(R, '#a8322f', x + w / 2 + 0.5, y + 5, w / 2, 4.5); blob(R, '#d8483c', x + w / 2, y + 4, w / 2 - 1, 3.5);
    R('#ffffff', x + 3, y + 3, 2, 2); R('#ffffff', x + w - 5, y + 4, 2, 1); R('#ffffff', x + (w >> 1), y + 1, 2, 1);
  }
  return finish();
}

// One pointed leaf from (x, y), in the direction a, with a light rib. bend: how much its tip hangs down.
function leaf(R: Pen, g: string, x: number, y: number, a: number, length: number, wide: number, bend: number) {
  for (const rib of [false, true]) for (let k = 0; k <= length; k++) {
    const u = k / length, w = rib ? 1 : Math.max(1, Math.round(wide * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12))));
    const px = Math.round(x + Math.cos(a) * k), py = Math.round(y + Math.sin(a) * k + bend * u * u);
    if (!rib) { R(shade(g, -0.3), px - (w >> 1), py - (w >> 1) + 1, w, w); R(g, px - (w >> 1), py - (w >> 1), w, Math.max(1, w - 1)); }
    else if (u > 0.15 && u < 0.85) R(shade(g, 0.4), px, py, 1, 1);
  }
}
// The leafy plants you can cut, brighter than what grows along the edges: a fern, broad leaves, and tall ones with flowers.
// And what is left of one.
function shrub(kind: number, g: string) {
  const { R, finish } = pen(40, 40), n = [9, 7, 8][kind];
  // The outer leaves first, so the ones in the middle are in front.
  for (const k of Array.from({ length: n }, (_, k) => k).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2))) {
    const side = (k - (n - 1) / 2) / ((n - 1) / 2), a = -Math.PI / 2 + side * [1.45, 1.35, 1][kind], tone = shade(g, k % 2 ? -0.16 : 0.06);
    if (kind) leaf(R, tone, 20, 31, a, kind === 1 ? 17 : 21, kind === 1 ? 7 : 4, 6 * Math.abs(side));
    else for (let m = 3; m < 19; m++) { // a frond: small leaves on both sides of a stem
      const x = Math.round(20 + Math.cos(a) * m), y = Math.round(31 + Math.sin(a) * m * 1.15 + 9 * Math.abs(side) * (m / 19) ** 2), w = Math.max(1, Math.round((19 - m) / 4));
      R(shade(tone, 0.35), x, y, 1); if (m % 3) { R(tone, x - w, y - 1, w, 1); R(shade(tone, -0.25), x + 1, y, w, 1); }
    }
  }
  if (kind) for (const [x, y, w] of [[13, 29, 7], [20, 28, 8], [16, 26, 7]]) leaf(R, shade(g, 0.14), x + 3, y + 4, -Math.PI / 2 + (x - 17) * 0.12, w, 4, 0);
  if (kind === 2) for (const [x, y] of [[20, 7], [11, 12], [29, 13]]) { R('#ff9ab0', x - 1, y, 5, 1); R('#ff9ab0', x + 1, y - 2, 1, 5); R('#f8e26a', x + 1, y, 1, 1); }
  return finish(false, '#14302a');
}
function stubble() {
  const { R, finish } = pen(32, 32);
  for (const [x, h] of [[9, 5], [13, 8], [17, 6], [21, 7]]) { R('#7a5038', x, 25 - h, 2, h); R('#d9a877', x, 25 - h, 2, 1); }
  for (const [x, y] of [[6, 24], [11, 26], [18, 25], [24, 23]]) { R('#5f9e4e', x, y, 4, 2); R('#86c060', x, y, 2, 1); }
  return finish();
}

// A big pine that stands in the way, much taller than a fighter, who can walk behind it.
export const TRUNK = { w: 96, h: 132, y: 116 }; // y: the row on the middle of its tile
function bigTree(kind: number, size: number) {
  const [light, dark] = BIOMES.find(b => b.pines.includes(kind))!.tuft;
  const { R, finish } = pen(TRUNK.w, TRUNK.h);
  pine(R, kind, 48, 128, size);
  for (const [x, n] of [[36, 3], [40, 5], [54, 4], [58, 3]]) { R(shade(dark, 0.1), x, 129 - n, 1, n); R(shade(light, -0.25), x + 1, 130 - n, 1, n - 1); } // grass at its foot
  return finish(false, '#14302a');
}
function stump() {
  const { R, finish } = pen(THING.w, THING.h), bark = '#7a5038', wood = '#d9a877';
  R(bark, 5, 13, 26, 20); R(bark, 2, 31, 9, 5); R(bark, 25, 31, 9, 5); R(bark, 12, 32, 12, 5);
  R(shade(bark, 0.2), 7, 18, 2, 14); R(shade(bark, 0.2), 14, 20, 1, 12); R(shade(bark, -0.35), 26, 17, 5, 17); R(shade(bark, -0.35), 19, 20, 2, 13); R(shade(bark, -0.25), 11, 19, 1, 9);
  blob(R, shade(bark, -0.2), 18, 13, 13, 8); blob(R, wood, 18, 12, 11, 6.5); blob(R, shade(wood, -0.22), 18, 12, 8, 4.6); blob(R, wood, 18, 12, 6.5, 3.6); blob(R, shade(wood, -0.22), 18, 12, 3, 1.8);
  R(shade(wood, 0.4), 10, 8, 7, 1);
  R('#5c9a4c', 4, 14, 6, 5); R('#86c060', 4, 14, 5, 2); R('#5c9a4c', 5, 19, 2, 4); // moss
  R('#f3e3c3', 28, 25, 2, 4); R('#d8483c', 26, 22, 6, 3); R('#ffffff', 27, 22, 1, 1); R('#ffffff', 30, 23, 1, 1); // a mushroom
  return finish();
}
function boulder() {
  const { R, finish } = pen(THING.w, THING.h), g = '#8b8794';
  blob(R, shade(g, -0.4), 18, 23, 16, 14); blob(R, g, 16, 20, 14, 11.5); blob(R, shade(g, 0.25), 12, 15, 8, 6); R(shade(g, 0.5), 8, 12, 6, 1);
  R(shade(g, -0.35), 20, 15, 1, 6); R(shade(g, -0.35), 21, 20, 4, 1); R(shade(g, -0.35), 24, 21, 1, 4); R(shade(g, -0.25), 9, 24, 5, 1);
  blob(R, '#5c9a4c', 20, 11, 9, 4); blob(R, '#86c060', 18, 10, 6, 2.4); R('#5c9a4c', 26, 13, 3, 5); R('#5c9a4c', 14, 13, 2, 4);
  for (const x of [3, 9, 24, 30]) { R('#5c9a4c', x, 32, 1, 4); R('#86c060', x + 1, 30, 1, 6); R('#5c9a4c', x + 2, 33, 1, 3); }
  return finish();
}

// A vine that hangs down from a point, with leaves on both sides and now and then a flower.
export function vine(R: Pen, x: number, y: number, length: number, n: number) {
  for (let k = 0; k < length; k++) R('#2f6b3c', x + Math.round(Math.sin(k / 5 + n) * 1.6), y + k, k < length * 0.6 ? 2 : 1);
  for (let k = 1; k < length; k += 3) {
    const at = x + Math.round(Math.sin(k / 5 + n) * 1.6), left = (k + n) % 2 === 0, g = hash(k, n, 1) < 0.5 ? '#4f9a48' : '#3f8248';
    R(g, left ? at - 3 : at + 2, y + k, 3, 2); R('#86c060', left ? at - 3 : at + 3, y + k, 2, 1);
    if (hash(k, n, 2) < 0.1) { R('#f6c6e0', left ? at - 3 : at + 2, y + k - 1, 3, 2); R('#f8e26a', left ? at - 2 : at + 3, y + k, 1, 1); }
  }
}

// Old castle stone, from the row base upward. height: how high it still stands in each column. top: how much of its upper side shows.
const STONE = '#8d8a98';
export function masonry(R: Pen, x0: number, w: number, base: number, height: (x: number) => number, n: number, top = 6) {
  for (let x = x0; x < x0 + w; x++) for (let up = 0, h = height(x); up < h; up++) {
    const row = Math.floor(up / 9), along = x + (row % 2) * 8, tone = hash(Math.floor(along / 16), row, n), seam = up % 9 === 8 || along % 16 === 15;
    R(up >= h - top ? shade(STONE, up === h - 1 ? 0.55 : 0.32) : seam ? shade(STONE, -0.5) : tone < 0.07 ? shade(STONE, -0.6)
      : shade(tone > 0.88 ? '#6f8f62' : STONE, (tone - 0.6) * 0.45 + (up % 9 === 7 ? 0.16 : up % 9 === 0 ? -0.16 : 0)), x, base - up, 1);
  }
}
// Moss along the top edge of a wall.
export function moss(R: Pen, x0: number, w: number, base: number, height: (x: number) => number, n: number) {
  for (let x = x0; x < x0 + w; x++) if (hash(x >> 3, n, 5) < 0.55) { const y = base - height(x) + 1, d = 2 + Math.floor(hash(x >> 1, n, 6) * 4); R('#5c9a4c', x, y, 1, d); R('#86c060', x, y, 1, 1); }
}

// Pieces of ruin that stand in a room. long: how many tiles wide. The lowest row is the front edge of the tile.
export const RUIN = { h: 72, y: 54 }; // y: the row on the middle of the tile
const LOOKS = 4; // of each kind
function ruin(long: number, n: number) {
  const w = long * TILE, { R, finish } = pen(w, RUIN.h), base = RUIN.h - 3, height = (x: number) => 36 + Math.floor(hash(Math.min(Math.floor(x / 10), Math.floor(w / 10) - 1), n, 11) * 4) * 7;
  masonry(R, 1, w - 2, base, height, n);
  moss(R, 1, w - 2, base, height, n);
  for (let k = 0; k < long * 2; k++) if (hash(k, n, 12) < 0.75) { const x = 5 + k * 16 + Math.floor(hash(k, n, 13) * 8), h = height(x); vine(R, x, base - h + 2, Math.floor(h * (0.45 + hash(k, n, 14) * 0.5)), k + n); }
  return finish();
}
function column(n: number) {
  const { R, finish } = pen(TILE, RUIN.h), base = RUIN.h - 3, h = [58, 46, 34, 52][n];
  R(shade(STONE, -0.2), 3, base - 6, 26, 7); R(shade(STONE, 0.25), 3, base - 7, 26, 2); R(shade(STONE, -0.45), 3, base, 26, 1); // its foot
  for (let x = 7; x < 25; x++) { // round, with grooves, and broken off at a slant
    const top = base - h + Math.floor((x - 7) / 4) * (n % 2 ? 2 : -2), groove = (x - 7) % 4 === 3;
    R(shade(STONE, 0.3 - (x - 7) * 0.038 - (groove ? 0.18 : 0)), x, top, 1, base - 7 - top); R(shade(STONE, 0.5), x, top, 1, 3);
  }
  for (const y of [20, 38]) if (y < h - 6) R(shade(STONE, -0.45), 7, base - y, 18, 1);
  if (n === 0) { R(shade(STONE, 0.1), 4, base - h - 8, 24, 8); R(shade(STONE, 0.45), 4, base - h - 8, 24, 2); R(shade(STONE, -0.35), 4, base - h - 1, 24, 1); } // its head is still there
  vine(R, 11, base - h + 4, h - 12, n); vine(R, 20, base - h + 6, Math.floor(h * 0.5), n + 3);
  return finish();
}
// One tile of the castle's outer wall, behind the north side of a room.
const FACE = { h: 76 };
function face(kind: number) {
  const { R, finish } = pen(TILE, FACE.h), base = FACE.h - 1, height = (x: number) => (kind === 5 ? 30 + Math.floor(x / 11) * 8 : kind === 4 ? 60 - Math.floor(x / 11) * 9 : x % 32 < 16 ? 72 : 60); // with battlements, unless it has crumbled
  masonry(R, 0, TILE, base, height, 40 + kind, 4);
  if (kind === 1) { // a window with a pointed arch
    [2, 4, 6, 8, 10, 10, 12, 12].forEach((n, i) => R(shade(STONE, 0.25), 16 - n / 2 - 2, 26 + i, n + 4));
    R(shade(STONE, 0.25), 8, 34, 16, 18); R(shade(STONE, -0.3), 7, 52, 18, 3);
    [2, 4, 6, 8, 10, 10, 12, 12].forEach((n, i) => R('#16121f', 16 - n / 2, 28 + i, n)); R('#16121f', 10, 36, 12, 16); R('#2b2740', 15, 30, 2, 22); R('#2b2740', 10, 42, 12, 1);
  }
  if (kind === 2) { // what is left of a banner
    R('#5a3b2c', 7, 22, 18, 2); R('#8f2f3a', 9, 24, 14, 24); R('#b5444a', 9, 24, 3, 22); R('#6a2030', 20, 24, 3, 20); R('#e0b84a', 14, 30, 4, 8); R('#e0b84a', 12, 32, 8, 3);
    for (const [x, n] of [[9, 7], [12, 3], [15, 9], [19, 5]]) R('#8f2f3a', x, 48, 3, n);
  }
  moss(R, 0, TILE, base, height, 40 + kind);
  for (const [x, n] of kind === 1 ? [[3, 40], [28, 30]] : kind === 2 ? [[4, 34], [28, 52]] : [[5, 48], [13, 30], [22, 56], [28, 24]]) { const h = height(x); vine(R, x, base - h + 1, Math.min(n, h - 4), x + kind); }
  return finish();
}
// Vines that hang from the trees behind a clearing.
function curtain(n: number) {
  const { R, finish } = pen(38, 52);
  for (let k = 0; k < 3; k++) vine(R, 6 + k * 12, 1, 22 + Math.floor(hash(k, n, 21) * 27), k + n * 4);
  return finish();
}
// Vines that creep over the ground: a few strands that spread from one root, thinner toward their ends.
export const CREEPER = { w: 84, h: 60 };
function creeper(n: number) {
  const { R, finish } = pen(CREEPER.w, CREEPER.h), first = hash(n, 1, 24) * 6.28;
  for (let arm = 0; arm < 4; arm++) {
    let x = CREEPER.w / 2, y = CREEPER.h / 2, way = first + arm * 1.57 + hash(arm, n, 25) * 0.8;
    for (let k = 0, end = 20 + hash(arm, n, 26) * 22; k < end; k++) {
      way += (hash(k >> 2, arm, n + 27) - 0.5) * 0.55;
      x += Math.cos(way); y += Math.sin(way) * 0.75;
      const a = Math.round(x), b = Math.round(y), side = k % 8 < 4 ? 1 : -1;
      if (a < 5 || b < 5 || a > CREEPER.w - 7 || b > CREEPER.h - 7) break;
      R('#2f6b3c', a, b, k < end * 0.6 ? 2 : 1, 2);
      if (k % 4 === 2) { // a leaf, across from the way it grows
        const u = a + Math.round(-Math.sin(way) * 3 * side), v = b + Math.round(Math.cos(way) * 3 * side);
        R(hash(k, arm, n) < 0.5 ? '#4f9a48' : '#3f8248', u - 1, v - 1, 4, 3); R('#86c060', u - 1, v - 1, 2, 1);
        if (hash(k, arm, n + 9) < 0.1) { R('#f6c6e0', u - 1, v - 1, 3, 3); R('#f8e26a', u, v, 1, 1); }
      }
    }
  }
  return finish();
}
function rubble() {
  const { R, finish } = pen(28, 16);
  for (const [x, y, w, h] of [[2, 7, 10, 7], [11, 3, 9, 6], [16, 9, 9, 5]]) { R(STONE, x, y, w, h); R(shade(STONE, 0.4), x, y, w, 2); R(shade(STONE, -0.35), x, y + h - 2, w, 2); }
  R('#5c9a4c', 12, 3, 5, 2); R('#86c060', 3, 7, 3, 1);
  return finish();
}

// Small things on the ground, which you walk over.
function litter(kind: number) {
  const { R, M, finish } = pen(18, 16);
  if (kind === 0) { // a fern
    for (let k = 0; k < 6; k++) { M('#5f9e4e', 2 + k, 6 + k, 2); M('#86c060', 2 + k, 5 + k, 1); M('#5f9e4e', 5 + (k >> 1), 2 + k, 1); }
    R('#86c060', 8, 2, 2, 11);
  } else if (kind === 1) { // red mushrooms
    for (const [x, y] of [[2, 4], [10, 7]]) { R('#f3e3c3', x + 2, y + 3, 2, 4); R('#d8483c', x, y, 6, 3); R('#d8483c', x + 1, y - 1, 4, 1); R('#ffffff', x + 1, y, 1, 1); R('#ffffff', x + 4, y + 1, 1, 1); }
  } else if (kind === 2) { // pebbles
    for (const [x, y, w] of [[2, 8, 6], [9, 5, 4], [11, 10, 5]]) { R('#8b8794', x, y, w, 3); R('#b9b4c0', x, y, w - 1, 1); }
  } else if (kind === 3) { // a fallen branch
    R('#7a5038', 2, 8, 14, 2); R('#a87850', 2, 8, 12, 1); R('#7a5038', 6, 5, 2, 3); R('#7a5038', 11, 10, 2, 3); R('#6a9445', 4, 4, 3, 2);
  } else { // brown mushrooms
    for (const [x, y] of [[3, 6], [8, 3], [12, 8]]) { R('#f3e3c3', x + 1, y + 2, 2, 3); R('#b5723c', x, y, 4, 2); R('#d9a877', x, y, 2, 1); }
  }
  return finish();
}

export const PIECE = 16; // tiles along each side of one piece
// piece() draws one square piece of the forest: the ground, and the leaves in front, which cover whoever walks behind them.
// Whole maps are too big to draw at once, and even a piece takes longer than one frame, so it stops now and then to be continued. things: what stands in the rooms, each with its middle in the game world.
// ruins: the rooms where a castle stood. The sections say which biome is where.
// paint: draws more on the ground, after everything else, in pixels of the whole map.
export function forest(map: readonly string[], ruins: readonly Room[], { weights, at: biomeAt, inCourt }: Sections, paint?: (x: CanvasRenderingContext2D) => void) {
  const wide = map[0].length, high = map.length;
  const floor = (i: number, j: number) => { const t = map[j]?.[i]; return !!t && t !== '#'; };

  // How many tiles each one is from the nearest wall, and each wall from the nearest floor.
  const reach = (from: (i: number, j: number) => boolean) => {
    const far: number[][] = map.map((row, j) => [...row].map((_, i) => (from(i, j) ? 0 : 99))), todo = far.flatMap((row, j) => row.flatMap((n, i) => (n ? [] : [[i, j]])));
    for (const [i, j] of todo) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (far[j + b]?.[i + a] === 99) { far[j + b][i + a] = far[j][i] + 1; todo.push([i + a, j + b]); }
    }
    return far;
  };
  const stands = (ch?: string) => ch === 'o' || ch === 'r' || ch === 't'; // things in the way, with ground under them
  const castle = (i: number, j: number, more = 0) => ruins.some(r => i >= r.x - more && i < r.x + r.w + more && j >= r.y - more && j < r.y + r.h + more);
  // The outer wall stands on the wall tiles above the floor, where it cannot cover any other floor.
  const faced = (i: number, j: number) => map[j]?.[i] === '#' && floor(i, j + 1) && castle(i, j + 1, 1) && !floor(i, j - 1) && !floor(i, j - 2);
  // Which thing stands on a tile, if one does. Some stand where the map has a tree, which blocks the same tile.
  const standsAt = (i: number, j: number) => { const ch = map[j]?.[i], { stands: all, fewer } = BIOMES[biomeAt(i, j)]; if (ch !== 'o' && !(ch === 't' && hash(i, j, 319) < fewer)) return ''; return all[Math.floor(hash(i, j, 80) * all.length)]; };
  const inside = reach((i, j) => map[j][i] !== '.' && !stands(map[j][i])), outside = reach(floor);

  // How far under water a place in a swamp is: below 0 is dry. Pools keep off the edges, and shrink where the swamp ends.
  const pool = (px: number, py: number, wet: number, d: number) => hills(px, py, 74, 310) * 0.72 + hills(px, py, 19, 311) * 0.28 - 0.53 - (1 - wet) * 0.5 - Math.max(0, 2 - d) * 0.25;
  const wetAt = (i: number, j: number) => weights(i, j).reduce((sum, w, k) => sum + (BIOMES[k].swamp ? w : 0), 0);
  const ponded = (i: number, j: number) => map[j]?.[i] === '.' && !castle(i, j) && pool((i + 0.5) * TILE, (j + 0.5) * TILE, wetAt(i, j), inside[j][i]) > 0.02;
  const WATER = ['#2f4a3c', '#36564a', '#3f6355'].map(rgb), BANK = rgb('#2b3326'), GLINT = rgb('#7fa08a');

  const SLABS = ['#6d7274', '#777c7e', '#828688', '#92969a'].map(rgb);

  function* piece(left: number, top: number) { // which one, counted in pieces
    const { c: ground, x } = canvas(PIECE * TILE, PIECE * TILE), { c: front, x: fx } = canvas(PIECE * TILE, PIECE * TILE);
    const ox = left * PIECE * TILE, oy = top * PIECE * TILE;
    // Visits the tiles of this piece, and some around it, whose trees reach into it.
    function* tiles(more: number, rows: number, visit: (ch: string, i: number, j: number) => void) { // rows: how many to do between stops
      for (let j = Math.max(0, top * PIECE - more), n = 1; j < Math.min(high, (top + 1) * PIECE + more); j++, n++) {
        for (let i = Math.max(0, left * PIECE - more); i < Math.min(wide, (left + 1) * PIECE + more); i++) visit(map[j][i], i, j);
        if (n % rows === 0) yield;
      }
    }
    x.fillStyle = '#12241f'; x.fillRect(0, 0, ground.width, ground.height);
    x.translate(-ox, -oy); fx.translate(-ox, -oy);
    yield* tiles(0, 2, (ch, i, j) => {
      if (outside[j][i] > 1) return;
      const picture = x.createImageData(TILE, TILE), X = i * TILE, Y = j * TILE;
      const deep = (px: number, py: number) => { // the distance from a wall, smoothed between tiles
        const u = px / TILE - 0.5, v = py / TILE - 0.5, a = Math.floor(u), b = Math.floor(v), at = (p: number, q: number) => inside[b + q]?.[a + p] ?? 0;
        return (at(0, 0) * (a + 1 - u) + at(1, 0) * (u - a)) * (b + 1 - v) + (at(0, 1) * (a + 1 - u) + at(1, 1) * (u - a)) * (v - b);
      };
      const wall = (px: number, py: number) => solid(map, (px + 0.5) / DETAIL, (py + 0.5) / DETAIL) && !stands(map[Math.floor(py / TILE)]?.[Math.floor(px / TILE)]);
      // The colors of the ground here: of one biome, or a mix of them.
      const kind = BIOMES[biomeAt(i, j)], [nw, ne, sw, se] = [weights(i, j), weights(i + 1, j), weights(i, j + 1), weights(i + 1, j + 1)];
      const only = BIOMES.find((_, k) => nw[k] === 1 && ne[k] === 1 && sw[k] === 1 && se[k] === 1);
      const tint = (from: 'grass' | 'dirt', n: number, p: number, q: number) => {
        if (only) return only[from][n];
        const u = (p + 0.5) / TILE, v = (q + 0.5) / TILE, mix = [0, 0, 0];
        BIOMES.forEach((b, k) => { const w = (nw[k] * (1 - u) + ne[k] * u) * (1 - v) + (sw[k] * (1 - u) + se[k] * u) * v; if (w) b[from][n].forEach((c, m) => { mix[m] += c * w; }); });
        return mix;
      };
      const damp = [wetAt(i, j), wetAt(i + 1, j), wetAt(i, j + 1), wetAt(i + 1, j + 1)], swampy = damp.some(w => w > 0) && !castle(i, j);
      const paved = castle(i, j), stone = (px: number, py: number) => map[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] === 'r';
      for (let q = 0; q < TILE; q++) for (let p = 0; p < TILE; p++) {
        const px = X + p, py = Y + q, speck = hash(px >> 1, py, 2);
        let color: number[], light = 1;
        const bent = Math.round((hills(px, py, 7, 7) - 0.5) * 7); // so the edge of the ground is not a straight line
        if (wall(px + bent, py + bent)) color = DEEP;
        else {
          const d = deep(px, py) + hills(px, py, 26, 3) * 0.9 + (hash(px, py, 9) - 0.5) * 0.12, bare = hills(px, py, 80, 4) * 0.7 + hills(px, py, 20, 10) * 0.3 - Math.max(0, d - 4.2) * 0.05;
          if (d > 3.1 && bare > 0.27) color = tint('dirt', speck > 0.93 ? 2 : speck < 0.06 || d < 3.16 ? 0 : 1, p, q);
          else color = tint('grass', Math.max(0, Math.min(3, Math.floor(hills(px, py, 34, 5) * 2.4 + hills(px, py, 9, 6) * 0.9 + (speck > 0.92 ? 1 : 0)))), p, q);
          if (paved && d > 1.3 && hills(px, py, 46, 14) * 0.75 + hills(px, py, 11, 15) * 0.25 > 0.43) { // the castle's floor, where grass has not covered it
            const row = Math.floor(py / 14), along = px + (row % 2) * 11, slab = hash(Math.floor(along / 22), row, 16), seam = py % 14 === 0 || along % 22 === 0;
            if (slab > 0.12) color = seam ? tint('grass', 0, p, q) : SLABS[(slab > 0.7 ? 2 : slab > 0.4 ? 1 : 0) + (py % 14 === 1 ? 1 : 0)].map(c => c + (speck > 0.94 ? 10 : speck < 0.05 ? -12 : 0));
          }
          if (swampy) {
            const u = p / TILE, v = q / TILE, n = pool(px, py, (damp[0] * (1 - u) + damp[1] * u) * (1 - v) + (damp[2] * (1 - u) + damp[3] * u) * v, d);
            if (n > 0) color = n < 0.012 ? BANK : n < 0.022 || (py % 9 === 0 && hills(px, py, 11, 312) > 0.72) ? GLINT : WATER[n > 0.1 ? 0 : n > 0.05 ? 1 : 2];
          }
          light = stone(px - 7, py) || stone(px, py - 5) ? 0.68 : wall(px, py - 7) || wall(px - 4, py) ? 0.62 : wall(px, py - 13) || wall(px - 8, py) ? 0.8 : 1; // shade under the trees
        }
        const k = (q * TILE + p) * 4;
        picture.data[k] = color[0] * light; picture.data[k + 1] = color[1] * light; picture.data[k + 2] = Math.min(255, color[2] * (light + (1 - light) * 0.35)); picture.data[k + 3] = 255;
      }
      x.putImageData(picture, X - ox, Y - oy); // this ignores translate
      if (ch !== '.') return;
      if (ponded(i, j)) { if (hash(i, j, 313) < 0.3) x.drawImage(remains[`lily-${hash(i, j, 314) < 0.4 ? 0 : 1}`], X + 2, Y + 6); return; } // nothing else grows in the water
      // Grass in tufts, flowers in groups, and now and then something bigger.
      for (let k = 0; k < 4; k++) {
        const a = X + Math.floor(hash(i, j, k + 20) * 28), b = Y + 4 + Math.floor(hash(i, j, k + 30) * 24), roll = hash(i, j, k + 40);
        const dirt = deep(a, b) > 2.7;
        if (roll < (dirt ? 0.12 : 0.6)) for (const [dx, h] of [[0, 3], [2, 5], [4, 3]]) { x.fillStyle = kind.tuft[dx === 2 ? 0 : 1]; x.fillRect(a + dx, b - h, 1, h); }
        else if (!dirt && hills(X, Y, 120, 8) > 0.55 && roll < 0.85) { // flowers
          x.fillStyle = kind.tuft[1]; x.fillRect(a + 1, b, 1, 3);
          x.fillStyle = kind.flowers[Math.floor(hills(X, Y, 200, 12) * 4)]; x.fillRect(a, b - 1, 3, 1); x.fillRect(a + 1, b - 2, 1, 3);
          x.fillStyle = '#c79a35'; x.fillRect(a + 1, b - 1, 1, 1);
        }
      }
      if (hash(i, j, 50) < (inside[j][i] < 2 ? 0.3 : 0.07)) x.drawImage(litters[kind.litter[Math.floor(hash(i, j, 51) * kind.litter.length)]], X + Math.floor(hash(i, j, 52) * 14), Y + Math.floor(hash(i, j, 53) * 16));
      if (paved && hash(i, j, 57) < 0.035) x.drawImage(stones, X + 2, Y + 8);
    });

    // Vines on the ground, most of them near walls and ruins. After all of the ground, because they are wider than a tile.
    yield* tiles(2, 10, (ch, i, j) => {
      if (ch === 't' && !standsAt(i, j)) { // the shade under it, darkest where trees stand close
        const cx = (i + 0.6) * TILE, cy = (j + 0.7) * TILE, soft = x.createRadialGradient(cx, cy, 6, cx, cy, 64);
        soft.addColorStop(0, 'rgba(10, 28, 26, 0.55)'); soft.addColorStop(0.45, 'rgba(10, 28, 26, 0.26)'); soft.addColorStop(1, 'rgba(10, 28, 26, 0)');
        x.fillStyle = soft; x.fillRect(cx - 64, cy - 64, 128, 128);
      }
      const by = inside[j][i] < 3 || [-2, -1, 1, 2].some(a => map[j]?.[i + a] === 'r' || map[j + a]?.[i] === 'r');
      if (ch === '.' && hash(i, j, 54) < (castle(i, j) ? (by ? 0.1 : 0.02) : by ? 0.035 : 0.006)) x.drawImage(creepers[Math.floor(hash(i, j, 55) * creepers.length)], Math.round((i + 0.5) * TILE - CREEPER.w / 2), Math.round((j + 0.5) * TILE - CREEPER.h / 2));
    });

    // What was left behind here. A grave has its mound in front of it.
    const lay = (name: string, i: number, j: number) => { const c = remains[name]; x.drawImage(c, Math.round((i + 0.5) * TILE - c.width / 2), Math.round((j + 0.5) * TILE - c.height / 2)); };
    yield* tiles(2, 10, (ch, i, j) => {
      if (GRAVES.includes(standsAt(i, j)) && map[j + 1]?.[i] === '.') lay('mound', i, j + 0.9);
      const { lies } = BIOMES[biomeAt(i, j)];
      if (ch !== '.' || inside[j][i] < 2 || hash(i, j, 315) > 0.016 || ponded(i, j) || [-1, 1].some(a => map[j][i + a] !== '.') || GRAVES.includes(standsAt(i, j - 1)) || inCourt(i, j)) return;
      lay(lies[Math.floor(hash(i, j, 316) * lies.length)], i, j);
    });

    // Trees, from the back to the front. None may cover the floor above it, so the first tiles below a clearing have bushes only.
    yield* tiles(2, 10, (ch, i, j) => {
      if (ch !== '#') return;
      const far = Math.min(3, outside[j][i] - 1), near = [-1, 0, 1].some(a => floor(i + a, j - 1));
      if (near || hash(i, j, 60) > (far ? 0.62 : 0.8)) return;
      const { pines } = BIOMES[biomeAt(i, j)], kind = pines[Math.floor(hash(i, j, 62) * pines.length)], side = +floor(i - 1, j) - +floor(i + 1, j); // leans away from the floor
      x.drawImage(trees[kind][Math.max(0, far)], Math.round((i + 0.5) * TILE - TREE.w / 2 + (side ? side * 8 : (hash(i, j, 63) - 0.5) * 14)), (j + 1) * TILE - TREE.h - (floor(i, j + 1) ? 2 : Math.floor(hash(i, j, 64) * 10)));
    });

    // The outer wall of a castle, in front of the trees, with a gap here and there.
    yield* tiles(3, 10, (_, i, j) => {
      if (faced(i, j) && hash(i, j, 65) > 0.08) x.drawImage(faces[Math.floor(hash(i, j, 66) * faces.length)], i * TILE, (j + 1) * TILE - FACE.h);
    });

    // Bushes along every edge. Those below the floor go in front of whoever stands there.
    const plant = (to: CanvasRenderingContext2D, px: number, py: number, n: number) => {
      const a = Math.round(px), b = Math.round(py), pick = hash(a, b, n), kind = Math.floor(hills(a, b, 70, 75) * 2 + hash(a, b, n + 3) * 2.4) % 4;
      const p = pick < 0.025 ? edging.rock : pick < 0.04 ? edging.log : pick < 0.06 ? edging.toadstools : edgings[biomeAt(Math.floor(px / TILE), Math.floor(py / TILE))][kind][pick < 0.4 ? 0 : pick < 0.8 ? 1 : 2];
      to.drawImage(p, Math.round(px - p.width / 2 + (hash(a, b, n + 1) - 0.5) * 9), Math.round(py - p.height / 2 + (hash(a, b, n + 2) - 0.5) * 6));
    };
    yield* tiles(2, 10, (ch, i, j) => {
      const X = i * TILE, Y = j * TILE;
      if (ch === '#') for (const k of [5, 16, 27]) {
        if ((map[j + 1]?.[i] === '.' || stands(map[j + 1]?.[i])) && (!faced(i, j) || hash(i, k, j) < 0.22)) plant(x, X + k, Y + TILE - 9, 70);
        if (map[j][i + 1] === '.') plant(x, X + TILE - 11, Y + k, 71);
        if (map[j][i - 1] === '.') plant(x, X + 11, Y + k, 72);
        if (map[j - 1]?.[i] === '.') plant(fx, X + k, Y + 6, 73);
      }
      if (ch === '#' && map[j + 1]?.[i] === '.' && !faced(i, j) && !floor(i, j - 1) && hash(i, j, 76) < 0.22) x.drawImage(curtains[Math.floor(hash(i, j, 77) * curtains.length)], X, Y - 24);
      if (ch >= '1' && ch <= '4') for (const k of [2, 11, 21, 30]) { // along the slope, a little inside the wall
        const [px, py, to] = ch === '1' ? [k - 7, 32 - k - 7, x] as const : ch === '2' ? [k + 7, k - 7, x] as const : ch === '3' ? [k - 4, k + 4, fx] as const : [k + 4, 32 - k + 4, fx] as const;
        plant(to, X + px, Y + py, 74);
      }
    });
    paint?.(x);
    return { ground, front };
  }

  // foot: how far down its picture the middle of its tile is.
  const things = map.flatMap((row, j) => [...row].flatMap((ch, i) => {
    const y = (j + 0.5) * T;
    if (standsAt(i, j)) return [{ x: (i + 0.5) * T, y, look: standsAt(i, j), foot: 1 - (THING.h - THING.y) / (stood[standsAt(i, j)]?.height ?? THING.h) }];
    if (ch === '.' && ponded(i, j) && hash(i, j, 317) < 0.2) return [{ x: (i + 0.5) * T, y: y + 3, look: `reeds-${hash(i, j, 318) < 0.5 ? 0 : 1}`, foot: 0.92 }];
    if (ch === 't') { // off the grid a little, and near others of its kind
      const { pines } = BIOMES[biomeAt(i, j)], kind = pines[Math.floor((hills(i, j, 7, 82) * 1.5 + hash(i, j, 83) * 0.5) * pines.length) % pines.length], big = hash(i, j, 84);
      return [{ x: (i + 0.5) * T + Math.round((hash(i, j, 85) - 0.5) * 8), y: y + Math.round((hash(i, j, 86) - 0.5) * 6), look: `tree-${kind}-${big < 0.45 ? 0 : big < 0.8 ? 1 : 2}`, foot: TRUNK.y / TRUNK.h }];
    }
    if (ch !== 'r' || row[i - 1] === 'r') return []; // pieces side by side are one picture
    let long = 1;
    while (row[i + long] === 'r') long++;
    const alone = long === 1 && map[j - 1][i] !== 'r' && map[j + 1][i] !== 'r';
    return [{ x: (i + long / 2) * T, y, look: `${alone ? 'column' : `ruin${long}`}-${Math.floor(hash(i, j, 81) * LOOKS)}`, foot: RUIN.y / RUIN.h }];
  }));
  return { piece, things };
}

// Soft drifting shapes that repeat without a seam. White, so it can be tinted: pale for mist, dark for shadows of clouds.
export const MIST = 256;
export function mist() {
  const { c, x } = canvas(MIST, MIST);
  for (let j = 0; j < MIST; j += 2) for (let i = 0; i < MIST; i += 2) {
    const n = hills(i, j, 64, 90, 4) * 0.65 + hills(i, j, 32, 91, 8) * 0.25 + hills(i, j, 16, 92, 16) * 0.1, step = n > 0.66 ? 3 : n > 0.57 ? 2 : n > 0.49 ? 1 : 0;
    if (step) { x.fillStyle = `rgba(255,255,255,${step / 3})`; x.fillRect(i, j, 2, 2); }
  }
  return c;
}

let trees: Picture[][] = [], edging: { bushes: Picture[][]; rock: Picture; log: Picture; toadstools: Picture }, litters: Picture[] = [];
let remains: Record<string, Picture> = {}, stood: Record<string, Picture> = {}; // see scenery.ts
const GRAVES = ['headstone', 'cross', 'broken-headstone'];
let edgings: Picture[][][] = []; // the bushes along the edges, for each biome
let faces: Picture[] = [], curtains: Picture[] = [], creepers: Picture[] = [], stones: Picture;
// For the castle, where the pine forest has come in, and nothing of the other biomes.
export const growth = () => ({ trees: trees.slice(0, BIOMES[0].pines.length), edging, litters, creepers, stones });
// Draws the parts that every forest is made of. Call it once, before forest().
export function growForest(): Record<string, Picture> {
  trees = PINES.map((_, kind) => [0, 1, 2, 3].map(far => tree(kind, [0, 0.35, 0.58, 0.72][far])));
  edgings = BIOMES.map(b => b.bushes.map((green, kind) => [0, 1, 2].map(size => bush(kind, size, green))));
  edging = { bushes: edgings[0], rock: rock(), log: log(), toadstools: toadstools() };
  remains = lying(); stood = standing();
  litters = [0, 1, 2, 3, 4].map(litter);
  faces = [0, 1, 2, 3, 4, 5].map(face); curtains = [0, 1, 2].map(curtain); creepers = [0, 1, 2, 3, 4].map(creeper); stones = rubble();
  const looks = [0, 1, 2, 3], ruined = Object.fromEntries(looks.flatMap(n => [[`column-${n}`, column(n)], ...[1, 2, 3].map(long => [`ruin${long}-${n}`, ruin(long, n)])]));
  const grown = Object.fromEntries(PINES.flatMap((_, n) => SIZES.map((size, k) => [`tree-${n}-${k}`, bigTree(n, size)])));
  const shrubs = Object.fromEntries(BIOMES.flatMap((b, n) => b.shrubs.map((green, kind) => [`shrub-${n}-${kind}`, shrub(kind, green)])));
  return { ...stood, ...ruined, ...grown, ...shrubs, stump: stump(), boulder: boulder(), stubble: stubble(), mist: mist() };
}

// Fireflies near a point: each has its own corner of the forest, and wanders and blinks there.
export function fireflies(cx: number, cy: number, w: number, h: number, time: number) {
  const SIZE = 56, all: { x: number; y: number; glow: number }[] = [];
  for (let j = Math.floor(cy / SIZE); j <= (cy + h) / SIZE; j++) for (let i = Math.floor(cx / SIZE); i <= (cx + w) / SIZE; i++) {
    const n = hash(i, j, 95), t = time / 1000 + n * 50, glow = Math.sin(t * (0.8 + n)) * 0.9;
    if (glow > 0) all.push({ x: (i + hash(i, j, 96)) * SIZE + Math.sin(t * 0.6) * 10, y: (j + hash(i, j, 97)) * SIZE + Math.sin(t * 0.9 + 1) * 7, glow });
  }
  return all;
}
