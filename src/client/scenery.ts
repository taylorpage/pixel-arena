// What makes each biome its own place: things that stand in the way, and remains that lie on the ground. biomes.ts says which are where.
import { blob, pen, shade } from './art.js';
import { hash } from '../shared/noise.js';

export const THING = { w: 36, h: 40, y: 22 }; // y: the row that stands on the middle of its tile
type Pen = ReturnType<typeof pen>['R'];
const MOSS = '#5c9a4c', BRIGHT = '#86c060', BONE = '#cbc2a6', STONE = '#8b8794', WOOD = '#6b4a38';

// A stroke from one point to another, this thick.
function line(R: Pen, color: string, x0: number, y0: number, x1: number, y1: number, w = 2) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= n; k++) R(color, Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), w, w);
}
const tufts = (R: Pen, light: string, dark: string) => { for (const x of [4, 9, 25, 30]) { R(dark, x, 33, 1, 4); R(light, x + 1, 31, 1, 6); R(dark, x + 2, 34, 1, 3); } };

/* ---- things that stand ---- */
function stone(R: Pen, g: string, cx: number, cy: number, rx: number, ry: number) {
  blob(R, shade(g, -0.4), cx, cy, rx, ry); blob(R, g, cx - 1.5, cy - ry * 0.18, rx * 0.86, ry * 0.8); blob(R, shade(g, 0.25), cx - rx * 0.3, cy - ry * 0.45, rx * 0.5, ry * 0.4);
}
function mossRock() { // almost all of it under moss
  const { R, finish } = pen(THING.w, THING.h);
  stone(R, '#7d8078', 18, 23, 16, 14);
  blob(R, shade(MOSS, -0.25), 18, 16, 14, 9); blob(R, MOSS, 17, 15, 13, 7.5); blob(R, BRIGHT, 13, 12, 7, 3.5);
  for (const [x, n] of [[5, 7], [10, 10], [16, 6], [22, 11], [28, 8]]) { R(shade(MOSS, -0.25), x, 20, 4, n); R(MOSS, x, 20, 3, n - 2); }
  for (let k = 0; k < 14; k++) R(k % 3 ? shade(MOSS, 0.3) : shade(MOSS, -0.35), 7 + Math.floor(hash(k, 1, 300) * 22), 9 + Math.floor(hash(k, 2, 300) * 11), 2, 1);
  tufts(R, BRIGHT, MOSS);
  return finish();
}
function rocks() { // a pile
  const { R, finish } = pen(THING.w, THING.h);
  stone(R, STONE, 20, 16, 9, 8); stone(R, '#7d8088', 9, 27, 8, 7.5); stone(R, '#96929c', 24, 27, 10, 8.5);
  blob(R, MOSS, 19, 10, 6, 2.6); R(BRIGHT, 15, 8, 6, 2); blob(R, MOSS, 25, 21, 6, 2.2); R(BRIGHT, 21, 19, 5, 1); R(MOSS, 4, 22, 6, 2);
  tufts(R, BRIGHT, MOSS);
  return finish();
}
function giantToadstool() {
  const { R, finish } = pen(THING.w, THING.h), cap = '#8a5a3c';
  R('#d8ccab', 14, 16, 8, 20); R('#b3a684', 19, 16, 3, 20); R('#d8ccab', 12, 33, 12, 3); R('#a2946f', 13, 21, 10, 2);
  blob(R, shade(cap, -0.4), 18, 13, 17, 9); blob(R, cap, 17, 11, 16, 8.5); blob(R, shade(cap, 0.22), 13, 8, 8, 4);
  for (const [x, y, w] of [[6, 11, 4], [15, 5, 4], [23, 9, 5], [14, 13, 3], [28, 14, 3]]) R('#e6dcb8', x, y, w, 2);
  R('#d8ccab', 27, 29, 3, 7); blob(R, cap, 28.5, 28, 5, 3.5); R(shade(cap, 0.3), 25, 26, 4, 1);
  for (const x of [5, 9]) { R(MOSS, x, 32, 1, 4); R(BRIGHT, x + 1, 30, 1, 6); }
  return finish();
}
function grave(kind: number) {
  const { R, finish } = pen(THING.w, THING.h), g = ['#8a919b', '#7f8791', '#868b92'][kind], dark = shade(g, -0.4), light = shade(g, 0.3);
  if (kind === 1) { // a cross
    R(dark, 14, 4, 9, 31); R(g, 14, 4, 7, 31); R(dark, 6, 11, 25, 8); R(g, 6, 11, 24, 6); R(light, 6, 11, 24, 1); R(light, 14, 4, 7, 1); R(light, 14, 4, 1, 7); R(light, 14, 18, 1, 15);
  } else { // a headstone, whole or with its top broken off
    for (let x = 7; x < 29; x++) {
      const u = (x - 17.5) / 11, top = kind ? 15 + Math.floor(hash(x >> 2, 3, 301) * 5) - Math.floor((x - 7) / 5) : Math.round(6 + 8 * (1 - Math.sqrt(1 - u * u)));
      R(x > 25 ? dark : g, x, top, 1, 35 - top); R(light, x, top, 1, 2);
    }
    R(light, 7, 16, 1, 18);
    if (!kind) { R(dark, 17, 11, 2, 8); R(dark, 14, 13, 8, 2); }
    for (const [y, w] of kind ? [[24, 12], [28, 8]] : [[22, 13], [25, 10], [28, 12]]) R(dark, 11, y, w, 1); // worn letters
    R(dark, 22, 20, 1, 5); R(dark, 23, 24, 1, 4);
  }
  R(shade(g, -0.2), 4, 33, 28, 4); R(shade(g, 0.1), 4, 33, 28, 1); // its foot
  R('#5b8a68', 5, 30, 5, 5); R('#7fb08a', 5, 30, 4, 1); R('#5b8a68', 23, 32, 7, 3); // lichen
  return finish();
}
function cairn() { // flat stones, one on top of the other
  const { R, finish } = pen(THING.w, THING.h);
  for (const [x, y, rx, ry, g] of [[18, 31, 15, 5.5, '#7f7668'], [17, 23, 12, 5, '#968b78'], [19, 16, 9, 4.5, '#847b70'], [17, 10, 6.5, 3.8, '#a0957f'], [18, 5, 4, 3, '#8d8374']] as const) stone(R, g, x, y, rx, ry);
  tufts(R, '#c4b25a', '#565a30');
  return finish();
}
function menhir() { // a standing stone with old signs
  const { R, finish } = pen(THING.w, THING.h, 14), g = '#8a8172';
  for (let y = -12; y < 36; y++) {
    const w = Math.round(10 + Math.min(1, (y + 13) / 12) * 9 + (hash(y >> 2, 4, 302) - 0.5) * 2), x = 18 - (w >> 1) + (y < 0 ? 1 : 0);
    R(g, x, y, w); R(shade(g, 0.28), x, y, 3); R(shade(g, -0.38), x + w - 5, y, 5);
  }
  for (const [x, y, w, h] of [[15, -3, 2, 9], [17, -3, 4, 2], [15, 10, 7, 2], [18, 10, 2, 9], [14, 23, 2, 6], [16, 25, 5, 2]]) R(shade(g, -0.55), x, y, w, h);
  tufts(R, '#c4b25a', '#565a30');
  return finish();
}
function reeds(n: number) { // you can walk through these
  const { R, finish } = pen(30, 40);
  for (let k = 0; k < 9; k++) { const x = 4 + Math.floor(hash(k, n, 303) * 21), h = 12 + Math.floor(hash(k, n, 304) * 16), lean = (hash(k, n, 305) - 0.5) * 8; line(R, k % 2 ? '#6f9440' : '#4f7436', x, 37, x + lean, 37 - h, 1); }
  for (const [x, y] of [[8, 6 + n * 3], [15, 3], [21, 9 - n * 2]]) { line(R, '#5d7a36', x + 1, 37, x + 1, y, 1); R('#6b4528', x, y + 2, 3, 9); R('#8d6038', x, y + 2, 1, 8); }
  return finish(false, '#14302a');
}

/* ---- things that lie on the ground ---- */
const skull = (R: Pen, x: number, y: number) => { R(BONE, x + 1, y, 7, 8); R(BONE, x, y + 1, 9, 5); R(shade(BONE, 0.4), x + 1, y, 5, 1); R('#2a2026', x + 1, y + 3, 2, 2); R('#2a2026', x + 5, y + 3, 2, 2); R('#2a2026', x + 4, y + 5, 1, 1); for (const k of [3, 5]) R('#2a2026', x + k, y + 7, 1, 1); };
const bone = (R: Pen, x0: number, y0: number, x1: number, y1: number) => { line(R, BONE, x0, y0, x1, y1); for (const [x, y] of [[x0, y0], [x1, y1]]) { R(shade(BONE, 0.3), x - 1, y, 2, 2); R(BONE, x + 1, y - 1, 2, 2); R(BONE, x + 1, y + 2, 1, 1); } };
function skeleton() { // on its back, as it fell
  const { R, finish } = pen(56, 32);
  skull(R, 3, 11); R(shade(BONE, -0.25), 13, 15, 21, 2);
  for (const [x, h] of [[16, 12], [20, 14], [24, 12], [28, 10]]) { R(BONE, x, 16 - h / 2, 2, h); R(shade(BONE, 0.3), x, 16 - h / 2, 2, 2); }
  R(BONE, 33, 11, 4, 10); bone(R, 38, 12, 45, 8); bone(R, 46, 8, 52, 11); bone(R, 38, 19, 51, 23);
  bone(R, 15, 8, 22, 4); bone(R, 15, 23, 25, 27);
  return finish();
}
function bones() {
  const { R, finish } = pen(32, 24);
  skull(R, 11, 4); bone(R, 4, 17, 13, 20); bone(R, 18, 20, 27, 14); bone(R, 23, 5, 28, 9); R(BONE, 6, 9, 3, 2);
  return finish();
}
function ribs() { // of something huge
  const { R, finish } = pen(76, 46);
  R(shade(BONE, -0.25), 6, 22, 56, 4); for (let x = 7; x < 62; x += 5) R(BONE, x, 21, 3, 5);
  for (const [k, h] of [11, 16, 19, 19, 16, 11].entries()) for (const side of [-1, 1]) for (let t = 0; t <= h; t++) { // they curve back
    const x = 14 + k * 8 + Math.round(6 * (t / h) ** 2); R(t < 3 ? shade(BONE, -0.2) : BONE, x, 23 + side * t, 3, 1); if (side < 0) R(shade(BONE, 0.3), x, 23 - t, 1, 1);
  }
  R(BONE, 62, 17, 9, 12); R(shade(BONE, 0.3), 62, 17, 7, 2); R('#2a2026', 64, 20, 3, 2); R('#2a2026', 64, 25, 3, 2); R(BONE, 71, 19, 3, 3); R(BONE, 71, 24, 3, 3);
  return finish();
}
function camp() { // a fire that went out long ago
  const { R, finish } = pen(40, 32);
  blob(R, '#2b2624', 20, 16, 12, 8); blob(R, '#45403c', 19, 16, 7, 4);
  line(R, '#1e1716', 13, 20, 27, 12, 3); line(R, '#3a2a22', 13, 12, 27, 20, 3); R('#8a837c', 18, 15, 4, 2);
  for (let k = 0; k < 9; k++) { const a = k * 0.7, x = Math.round(20 + Math.cos(a) * 14), y = Math.round(16 + Math.sin(a) * 10); if (k === 6) continue; blob(R, shade(STONE, -0.3), x, y, 4, 3); blob(R, STONE, x, y - 1, 3, 2); if (k % 3 === 0) R(MOSS, x - 2, y - 3, 3, 1); }
  return finish();
}
function wheel() {
  const { R, finish } = pen(40, 32);
  for (let k = 0; k < 8; k++) if (k !== 1 && k !== 4) line(R, shade(WOOD, 0.1), 19, 15, 19 + Math.cos(k * 0.785) * 14, 15 + Math.sin(k * 0.785) * 10, 2);
  for (let a = 0.9; a < 6.3; a += 0.05) { const x = Math.round(19 + Math.cos(a) * 15), y = Math.round(15 + Math.sin(a) * 11); R(WOOD, x, y, 3, 3); R(shade(WOOD, 0.3), x, y, 2, 1); }
  blob(R, shade(WOOD, 0.25), 20, 16, 4, 3); R('#2a2026', 19, 15, 2, 2); line(R, WOOD, 31, 27, 37, 24);
  return finish();
}
function arrows() {
  const { R, finish } = pen(32, 30);
  for (const [x, y, dx, h] of [[7, 25, 5, 17], [16, 27, -4, 19], [24, 24, 3, 15]]) {
    line(R, '#8a6a48', x, y, x + dx, y - h, 1); R('#3a2c26', x - 2, y, 5, 2);
    for (const k of [0, 3]) { R('#a8484a', x + dx - 1, y - h + k, 1, 3); R('#d4c9b8', x + dx + 1, y - h + k, 1, 3); }
  }
  return finish();
}
function mound() { // earth in front of a headstone
  const { R, finish } = pen(34, 38), g = '#5b5854';
  for (let y = 2; y < 35; y++) { const w = 22 - (y < 5 || y > 31 ? 6 : y < 8 || y > 28 ? 2 : 0), x = 17 - w / 2 + Math.round(hash(y >> 2, 7, 306) * 2 - 1); R(g, x, y, w); R(shade(g, 0.14), x + 1, y, 6); R(shade(g, -0.25), x + w - 4, y, 4); }
  for (let k = 0; k < 22; k++) R(shade(g, k % 2 ? 0.28 : -0.3), 8 + Math.floor(hash(k, 5, 306) * 16), 4 + Math.floor(hash(k, 6, 306) * 28), 2, 1);
  for (const [x, y] of [[7, 30], [24, 12], [21, 33], [9, 14]]) { R('#55786e', x, y - 3, 1, 4); R('#86bdb4', x + 1, y - 4, 1, 5); }
  return finish(false, '#3d4144');
}
// A mound that something has climbed out of. Drawn over the mound, and a little larger.
export function openGrave() {
  const { R, finish } = pen(42, 42), g = '#6a655f';
  for (const [x, y, rx, ry] of [[6, 14, 5, 6], [36, 20, 5, 8], [8, 31, 6, 6], [31, 35, 7, 5]]) { blob(R, shade(g, -0.3), x, y, rx, ry); blob(R, g, x - 1, y - 1, rx * 0.75, ry * 0.7); }
  blob(R, shade(g, -0.35), 21, 21, 14, 17); blob(R, '#2b2327', 21, 21, 11.5, 14.5); blob(R, '#140d14', 21, 23, 9, 11);
  for (let k = 0; k < 18; k++) { const a = k * 0.35; R(shade(g, k % 2 ? 0.2 : -0.2), Math.round(21 + Math.cos(a) * 14), Math.round(21 + Math.sin(a) * 17), 3, 2); }
  return finish(false, '#3d4144');
}
function lily(n: number) {
  const { R, finish } = pen(28, 20), g = '#5d9440';
  for (const [x, y, r] of n ? [[9, 8, 6], [20, 12, 5]] : [[13, 10, 7]]) { blob(R, shade(g, -0.35), x, y + 1, r, r * 0.62); blob(R, g, x, y, r, r * 0.62); R(shade(g, 0.3), x - 3, y - 2, 4, 1); R('#2c4038', x + 1, y, r, 1); }
  if (!n) { R('#f2d6e4', 9, 6, 7, 3); R('#ffffff', 11, 4, 3, 4); R('#f8e26a', 12, 7, 1, 1); }
  return finish(false, '#1c332a');
}

// The names here are the ones biomes.ts uses.
export const standing = () => ({ 'moss-rock': mossRock(), rocks: rocks(), 'giant-toadstool': giantToadstool(), headstone: grave(0), cross: grave(1), 'broken-headstone': grave(2), cairn: cairn(), menhir: menhir(), 'reeds-0': reeds(0), 'reeds-1': reeds(1) });
export const lying = (): Record<string, HTMLCanvasElement> => ({ skeleton: skeleton(), bones: bones(), ribs: ribs(), camp: camp(), wheel: wheel(), arrows: arrows(), mound: mound(), 'lily-0': lily(0), 'lily-1': lily(1) });
