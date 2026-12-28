// The monsters of the volcano, facing right, in the same frames as those of the forest: 0 and 1 walking, 2 about to attack.
import type { VolcanoKind } from '../shared/beetle.js';
import { FORESTER, GIANT, canvas, pen, shade, white } from './art.js';

const K = '#1d1024', ROCK = '#5b4a55', FIRE = '#d4511a', LAVA = '#f98f2a', GOLD = '#ffc94a', PALE = '#fff0a0';

const DRAW: Record<VolcanoKind, (f: number) => HTMLCanvasElement> = {
  magma(f) { // a drop of lava with a cooling skin. It flattens before a hop
    const { R, finish } = pen(FORESTER.w, FORESTER.h), low = f === 2 ? 5 : f * 2, wide = f === 2 ? 4 : f;
    [6, 12, 16, 20, 22, 24, 26, 26, 28, 28, 28, 28, 28, 28, 26, 24].slice(0, 16 - (low >> 1)).forEach((w, k) => { const n = w + wide, y = 20 + low + k - (low >> 1); R(LAVA, 22 - (n >> 1), y, n); R(FIRE, 22 + (n >> 1) - 6, y, 6); if (k > 1 && k < 9) R(GOLD, 22 - (n >> 1) + 3, y, 4); });
    for (const [x, y, w, h] of [[14, 20, 7, 3], [25, 19, 6, 4], [29, 27, 6, 4], [10, 29, 5, 3], [20, 17, 4, 2]]) { R('#5a2a26', x, y + low, w, h); R('#7d3c30', x, y + low, w, 1); }
    R(PALE, 20, 25 + low, 4, 4); R(PALE, 28, 25 + low, 4, 4); R(K, 22, 26 + low, 2, 3); R(K, 30, 26 + low, 2, 3); R(K, 19, 24 + low, 5, 1); R(K, 28, 24 + low, 5, 1);
    R('#6a1a14', 23, 31 + (low >> 1), 7, 2); if (f !== 2) { R(GOLD, 9, 33, 3, 2); R(GOLD, 35, 34, 2, 1); }
    return finish();
  },
  hound(f) {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), fur = '#4a333d', dark = shade(fur, -0.45), low = f === 2 ? 3 : 0;
    for (const [x, far] of [[10, 1], [27, 1], [7, 0], [24, 0]]) { const step = f === 1 ? (far ? -2 : 2) : f === 2 ? 1 : 0; R(far ? dark : fur, x + step, 26, 4, 10); R(far ? '#8f2a14' : LAVA, x + step, 34, 5, 2); }
    [[0, 9, 4], [1, 7, 8], [2, 10, 8], [4, 14, 6]].forEach(([x, y, h], k) => { R(k > 2 ? FIRE : LAVA, x, y + low + (f === 1 ? 1 : 0), 3, h); R(GOLD, x + 1, y + 2 + low, 1, h - 3); }); // a burning tail
    R(fur, 5, 17 + low, 26, 11); R(shade(fur, 0.18), 7, 18 + low, 22, 2);
    for (const [x, y, w] of [[10, 21, 4], [13, 23, 5], [20, 20, 3], [22, 22, 5]]) R(FIRE, x, y + low, w, 1); // cracks in its hide
    for (let x = 6; x < 28; x += 3) { const h = 4 + ((x + f * 2) % 4); R(FIRE, x, 17 + low - h, 3, h); R(GOLD, x + 1, 18 + low - (h >> 1), 1, h >> 1); } // a mane of fire
    R(fur, 25, 11 + low, 13, 12); R(shade(fur, 0.2), 27, 11 + low, 9, 2); R(shade(fur, 0.12), 32, 18 + low, 10, 5); R(K, 40, 17 + low, 3, 3);
    R(fur, 26, 5 + low, 3, 7); R(fur, 33, 5 + low, 3, 7); R(LAVA, 27, 8 + low, 1, 4);
    R(PALE, 33, 14 + low, 4, 2); R(LAVA, 35, 15 + low, 2, 1); R(dark, 32, 13 + low, 5, 1);
    if (f === 2) { R(LAVA, 34, 23 + low, 7, 3); R(PALE, 36, 24 + low, 4, 1); for (const x of [34, 37, 40]) R('#ffffff', x, 23 + low, 1, 2); } else R(FIRE, 34, 22 + low, 7, 1);
    return finish();
  },
  firebat(f) {
    const { R, M, finish } = pen(FORESTER.w, FORESTER.h), fur = '#4d2f3c', up = f === 1 ? 6 : f === 2 ? -5 : 0;
    for (let k = 0; k < 16; k++) {
      const y = 18 + Math.round((up * k) / 14) - Math.round(Math.sin((k / 14) * 3.1) * 3), h = 11 - (k >> 1) + (k % 4 === 0 ? 4 : k % 4 === 2 ? 1 : 0);
      M(FIRE, 16 - k, y, 1, h); M(LAVA, 16 - k, y, 1, h >> 1); M(GOLD, 16 - k, y, 1, 2); if (k % 5 === 0) M('#7a2418', 16 - k, y, 1, h - 3);
    }
    for (const [y, w] of [[14, 10], [15, 12], [16, 14], [17, 14], [18, 14], [19, 14], [20, 14], [21, 14], [22, 12], [23, 12], [24, 10], [25, 8], [26, 6]]) { R(fur, 22 - w / 2, y, w); R(shade(fur, -0.35), 22 + w / 2 - 3, y, 3); }
    M(fur, 15, 8, 3, 7); M(LAVA, 16, 10, 1, 4); R(FIRE, 20, 11, 4, 3); R(GOLD, 21, 9, 2, 4); // horns, with a flame between them
    M(PALE, 17, 17, 3, 3); M(K, 18, 18, 1, 2); R('#3a1220', 19, 22, 6, 2); M('#ffffff', 19, 22, 1, 3); M(shade(fur, -0.3), 18, 27, 2, 2);
    return finish();
  },
  scorpion(f) {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), shell = '#5a4668', dark = shade(shell, -0.4), low = f === 2 ? 2 : 0;
    for (const [k, x] of [9, 14, 19, 24].entries()) for (const near of [0, 1]) { const step = f === 1 ? ((k + near) % 2 ? 2 : -2) : 0; for (let t = 0; t < 8; t++) R(near ? shell : dark, x + step - Math.round(t * (k < 2 ? 0.6 : -0.4)) + near * 2, 27 + t, 2); }
    for (const [x, y, s] of f === 2 ? [[4, 20, 7], [3, 14, 6], [6, 8, 6], [12, 4, 6], [19, 3, 5]] : [[4, 20, 7], [1, 14, 6], [2, 8, 6], [7, 4, 6], [13, 4, 5]]) { R(shell, x, y, s, s); R(shade(shell, 0.3), x + 1, y, s - 2, 1); R(FIRE, x + s - 2, y + 2, 1, s - 3); } // the tail, over its back
    const [sx, sy] = f === 2 ? [24, 4] : [17, 6]; R(LAVA, sx, sy, 4, 4); R(PALE, sx + 1, sy + 1, 2, 2); R(GOLD, sx + 3, sy + 3, 2, 4);
    for (const [y, w] of [[19, 16], [20, 20], [21, 22], [22, 24], [23, 24], [24, 24], [25, 24], [26, 22], [27, 20], [28, 14]]) { R(shell, 18 - w / 2, y + low, w); R(dark, 18 + w / 2 - 4, y + low, 4); }
    R(shade(shell, 0.3), 9, 20 + low, 16, 1); for (const x of [11, 16, 21]) { R(FIRE, x, 21 + low, 1, 7); R(GOLD, x, 23 + low, 1, 2); } // light between its plates
    R(shell, 26, 21 + low, 8, 7); R(PALE, 30, 22 + low, 2, 2); R(PALE, 33, 23 + low, 1, 2);
    for (const [x, y, c] of [[33, 15 - (f === 2 ? 4 : 0), dark], [34, 25 - (f === 2 ? 2 : 0), shell]] as const) { R(c, x - 2, y + 4, 4, 3); R(c, x, y, 7, 8); R(shade(c, 0.3), x, y, 6, 1); R(c, x + 5, y - 1, 4, 3); R(c, x + 5, y + 6, 4, 3); R(FIRE, x + 5, y + 3, 2, 2); } // claws
    return finish();
  },
  ram(f) {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), hide = '#6b4a45', dark = shade(hide, -0.4), low = f === 2 ? 3 : 0, horn = '#d9c8b4';
    for (const [x, far] of [[9, 1], [25, 1], [6, 0], [22, 0]]) { const step = f === 1 ? (far ? -2 : 2) : 0; R(far ? dark : shade(hide, -0.15), x + step, 28, 5, 6); R(far ? '#8f2a14' : FIRE, x + step, 34, 5, 2); }
    [16, 22, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 28, 26, 22].forEach((w, k) => R(k > 11 ? dark : hide, 18 - w / 2, 14 + low + k, w));
    for (const [x, y, w, h] of [[5, 15, 9, 6], [13, 12, 9, 7], [21, 14, 8, 6], [8, 21, 8, 5], [18, 21, 8, 5]]) { R(ROCK, x, y + low, w, h); R(shade(ROCK, 0.3), x, y + low, w - 1, 1); R(LAVA, x, y + h + low, w, 1); R(shade(ROCK, -0.4), x + w - 2, y + low, 2, h); } // plates of rock, lava between
    R(hide, 27, 15 + low, 11, 14); R(shade(hide, 0.2), 28, 15 + low, 8, 2); R(shade(hide, 0.1), 36, 22 + low, 5, 6); R(K, 39, 23 + low, 2, 2);
    R(PALE, 34, 19 + low, 3, 2); R(LAVA, 36, 19 + low, 1, 2); R(dark, 33, 18 + low, 5, 1);
    for (const [x, y, w, h] of [[24, 10, 10, 4], [21, 13, 4, 9], [23, 21, 8, 3], [29, 17, 3, 5], [27, 16, 4, 2]]) { R(horn, x, y + low, w, h); R(shade(horn, -0.3), x, y + low + h - 1, w, 1); } // a curled horn
    for (const [x, y] of [[27, 10], [31, 10], [21, 16], [21, 19], [26, 21]]) R(shade(horn, -0.4), x, y + low, 1, 3);
    if (f === 2) { R('#d9ccd0', 41, 26 + low, 3, 2); R('#a3969a', 40, 29 + low, 3, 2); } // it snorts smoke
    return finish();
  },
  golem(f) { // it lifts its fists before a blow
    const { R, M, finish } = pen(FORESTER.w, FORESTER.h), up = f === 2, step = f === 1 ? 1 : 0, dark = shade(ROCK, -0.4);
    R(dark, 11 - step, 31, 9, 6); R(dark, 24 + step, 31, 9, 6);
    [22, 26, 28, 30, 30, 30, 30, 28, 28, 26, 26, 24, 24, 22, 20].forEach((w, k) => { R(ROCK, 22 - w / 2, 15 + k, w); R(dark, 22 + w / 2 - 6, 15 + k, 6); R(shade(ROCK, 0.22), 22 - w / 2, 15 + k, 2); });
    for (const [x, y, w, h] of [[18, 19, 8, 8], [14, 17, 4, 2], [26, 18, 5, 2], [16, 27, 2, 4], [25, 27, 2, 3], [12, 22, 6, 1], [26, 24, 6, 1]]) R(FIRE, x, y, w, h); R(LAVA, 19, 20, 6, 6); R(GOLD, 20, 21, 4, 4); R(PALE, 21, 22, 2, 2); // its burning heart
    [12, 14, 16, 16, 16, 16, 16, 14, 14].forEach((w, k) => { R(shade(ROCK, 0.08), 23 - w / 2, 5 + k, w); R(dark, 23 + w / 2 - 4, 5 + k, 4); });
    R(shade(ROCK, 0.35), 17, 5, 9, 1); M('#75616b', 13, 3, 4, 5); R(K, 18, 8, 11, 3); R(GOLD, 20, 8, 3, 2); R(GOLD, 26, 8, 2, 2); R(up ? LAVA : K, 21, 12, 5, up ? 2 : 1);
    for (const side of [0, 1]) {
      const x = side ? 34 : 2, y = up ? 1 : 17 + (side ? step : -step), c = side ? shade(ROCK, -0.2) : ROCK;
      R(c, x + 1, y + (up ? 9 : 0), 6, 10); R(FIRE, x + 2, y + (up ? 11 : 8), 4, 1); R(c, x, up ? y : y + 9, 8, 9); R(shade(c, 0.3), x, up ? y : y + 9, 7, 1); R(shade(c, -0.4), x + 6, (up ? y : y + 9) + 2, 2, 7);
    }
    return finish();
  },
  cone(f) { // a small volcano on feet. It boils over before a blow
    const { R, finish } = pen(FORESTER.w, FORESTER.h), up = f === 2;
    R(shade(ROCK, -0.45), 11 - (f === 1 ? 2 : 0), 33, 8, 4); R(shade(ROCK, -0.45), 25 + (f === 1 ? 2 : 0), 33, 8, 4);
    for (let k = 0; k < 24; k++) { const w = 12 + Math.round(k * 0.5 + (k / 24) ** 2 * 10), a = 22 - (w >> 1); R(ROCK, a, 11 + k, w); R(shade(ROCK, 0.24), a, 11 + k, 3); R(shade(ROCK, -0.38), a + w - (w >> 2), 11 + k, w >> 2); }
    R(FIRE, 16, 10, 12, 3); R(GOLD, 18, 10, 8, 2); R(PALE, 20, 10, 4, 1);
    for (const [x, h] of [[17, 8], [21, 5], [26, up ? 16 : 11]]) { R(FIRE, x, 12, 3, h); R(LAVA, x, 12, 2, h - 1); R(GOLD, x, 12, 1, h - 3); }
    if (up) for (const [x, y, w, h] of [[17, 4, 3, 6], [21, 1, 3, 9], [25, 5, 3, 5], [12, 5, 2, 2], [31, 3, 2, 2]]) { R(LAVA, x, y, w, h); R(PALE, x + 1, y + 1, 1, Math.max(1, h - 3)); }
    else for (const [x, y] of [[20, 5 - f * 2], [23, 2 + f * 2]]) R('#a3969a', x, y, 3, 3); // a puff of smoke
    R(K, 14, 21, 7, 5); R(K, 25, 21, 7, 5); R(GOLD, 16, 22, 4, 3); R(GOLD, 27, 22, 4, 3); R(PALE, 17, 23, 2, 1); R(PALE, 28, 23, 2, 1); R(shade(ROCK, -0.5), 13, 20, 8, 1); R(shade(ROCK, -0.5), 25, 20, 8, 1);
    R(K, 18, 29, 11, up ? 4 : 2); R(LAVA, 19, 30, 9, up ? 2 : 1);
    return finish();
  },
};
export const volcanoFrames = () => Object.entries(DRAW).flatMap(([kind, draw]) => [0, 1, 2].flatMap(f => {
  const c = draw(f);
  return [[`${kind}-${f}`, c], [`${kind}-${f}-white`, white(c)]] as [string, HTMLCanvasElement][];
}));

// Fenrir, the boss: a huge wolf with a headband and a lifting belt. up: arms overhead. low: the same, deep in a squat.
export function wolfFrames(): [string, HTMLCanvasElement][] {
  const fur = '#5d5463', light = '#a89aa4', dark = shade(fur, -0.42), red = '#c2372f', claw = '#f3e3c3';
  const draw = (back: boolean, step: number, pose: 'walk' | 'up' | 'low') => {
    const { R, M, finish } = pen(GIANT.w, GIANT.h), low = pose === 'low', o = low ? 11 : 0;
    if (back) for (let k = 0; k < 20; k++) R(k > 15 ? LAVA : dark, 36 + Math.round(Math.sin(k / 5) * 5), 58 + o + k - (low ? 4 : 0), 7); // tail
    for (const side of [0, 1]) { // legs: strong thighs, and paws with claws
      const X = (x: number, w: number) => (side ? GIANT.w - x - w : x), lift = step * (side ? -1 : 1) > 0 ? 4 : 0, c = side ? shade(fur, -0.18) : fur;
      if (low) { R(c, X(10, 24), 68, 24, 9); R(shade(c, 0.2), X(10, 24), 68, 22, 2); R(c, X(10, 11), 74, 11, 9); }
      else { R(c, X(19, 16), 62, 16, 13 - lift); R(shade(c, 0.2), X(20, 4), 63, 4, 10 - lift); R(c, X(21, 11), 73 - lift, 11, 10); }
      const x = X(low ? 7 : 18, 16); R(shade(c, -0.2), x, 82 - lift, 16, 6); for (const k of [1, 6, 11]) R(claw, x + k, 86 - lift, 3, 2);
    }
    // Body: wide shoulders, a narrow waist
    for (let k = 0; k < 27; k++) { const w = 52 - Math.round(Math.max(0, k - 5) * 0.75) - (k < 2 ? 6 : 0), a = 38 - (w >> 1); R(fur, a, 35 + o + k, w); R(shade(fur, 0.2), a, 35 + o + k, 3); R(dark, a + w - 7, 35 + o + k, 7); }
    if (back) { R(dark, 37, 38 + o, 2, 20); M(shade(fur, 0.14), 19, 40 + o, 14, 8); M(FIRE, 27, 50 + o, 4, 1); }
    else {
      [22, 28, 30, 30, 28, 24, 20, 18, 18, 18, 16, 16, 16, 14, 14].forEach((w, k) => R(light, 38 - w / 2, 40 + o + k, w)); // chest
      M(shade(light, -0.3), 24, 47 + o, 13, 1); R(shade(light, -0.3), 37, 41 + o, 2, 14); M(shade(light, -0.3), 30, 51 + o, 6, 1); M(shade(light, 0.3), 26, 41 + o, 8, 1);
    }
    R('#2f1c22', 19, 56 + o, 38, 7); R('#6e4a36', 19, 56 + o, 38, 2); if (!back) { R('#f0c84e', 32, 55 + o, 12, 9); R('#2f1c22', 35, 58 + o, 6, 3); } // his belt
    M('#8f2a2a', 19, 63 + o, 18, 6 - (low ? 2 : 0)); R('#6a1f24', 37, 63 + o, 2, 5);
    // Arms
    for (const side of [0, 1]) {
      const X = (x: number, w: number) => (side ? GIANT.w - x - w : x), c = side ? shade(fur, -0.18) : fur;
      if (pose === 'walk') {
        const s = o + step * (side ? 2 : -2); R(c, X(4, 14), 36 + s, 14, 16); R(shade(c, 0.22), X(6, 7), 37 + s, 7, 3); R(c, X(3, 12), 50 + s, 12, 14); R(red, X(3, 12), 58 + s, 12, 3); R(shade(c, -0.2), X(1, 15), 62 + s, 15, 9); for (const k of [2, 6, 10]) R(claw, X(1, 15) + k, 71 + s, 2, 4);
      } else { R(c, X(5, 16), 28 + o, 16, 14); R(shade(c, 0.25), X(7, 9), 29 + o, 9, 3); R(c, X(5, 11), 11 + o, 11, 20); R(shade(c, 0.2), X(6, 3), 12 + o, 3, 16); R(red, X(5, 11), 14 + o, 11, 3); R(shade(c, -0.2), X(4, 16), 3 + o, 16, 9); for (const k of [2, 7, 12]) R(claw, X(4, 16) + k, 1 + o, 2, 3); }
    }
    // Head, with a mane that glows at its ends
    const h = o + 2;
    for (const [x, y, n] of [[17, 26, 11], [20, 31, 11], [24, 35, 9]]) { M(dark, x, y + h, 7, n); M(LAVA, x + 1, y + h + n - 2, 3, 2); }
    M(fur, 23, 2 + h, 7, 13); M(dark, 23, 2 + h, 2, 11); M(back ? dark : '#d98f7a', 26, 6 + h, 2, 7); // ears
    [18, 22, 26, 28, 28, 30, 30, 30, 30, 30, 30, 30, 30, 28, 28, 26, 24, 22, 20].forEach((w, k) => { R(fur, 38 - w / 2, 11 + h + k, w); R(dark, 38 + w / 2 - 5, 11 + h + k, 5); });
    R(red, 23, 15 + h, 30, 4); R(shade(red, 0.3), 24, 15 + h, 22, 1); if (back) { R(red, 40, 18 + h, 4, 9); R(shade(red, -0.3), 45, 18 + h, 3, 7); return finish(); } // his headband, tied behind
    M(dark, 26, 20 + h, 8, 2); M(LAVA, 27, 22 + h, 6, 3); M(PALE, 29, 22 + h, 3, 2); // eyes
    [10, 14, 16, 16, 16, 16, 14, 12].forEach((w, k) => R(light, 38 - w / 2, 24 + h + k, w)); R(shade(light, 0.35), 34, 24 + h, 5, 2); R(K, 34, 24 + h, 8, 4); R('#6d5d76', 35, 24 + h, 3, 1);
    if (pose === 'walk') { R('#3a2030', 32, 31 + h, 12, 1); M('#ffffff', 32, 31 + h, 2, 3); }
    else { R('#6a1f24', 32, 30 + h, 12, 4); R('#ffffff', 33, 30 + h, 10, 1); R('#ffffff', 33, 33 + h, 10, 1); M('#8fd0f0', 20, 20 + h, 2, 4); } // clenched teeth and sweat
    return finish();
  };
  return [false, true].flatMap(back => ([['0', 0, 'walk'], ['1', 1, 'walk'], ['2', 0, 'walk'], ['3', -1, 'walk'], ['up', 0, 'up'], ['low', 0, 'low']] as const).flatMap(([name, step, pose]) => {
    const c = draw(back, step, pose), key = `${back ? 'back' : 'front'}-${name}`;
    return [[key, c], [`${key}-white`, white(c)]] as [string, HTMLCanvasElement][];
  }));
}
// His boulder: black plates with lava between them, lit from the left.
export function lavaBoulder() {
  const S = 60, { c, x } = canvas(S, S), plates = [[15, 16], [33, 11], [47, 22], [24, 31], [41, 38], [12, 38], [28, 49], [50, 50]];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i + 0.5 - S / 2, v = j + 0.5 - S / 2, r = Math.hypot(u, v) + Math.sin(Math.atan2(v, u) * 7) * 1.1;
    if (r > 28.5) continue;
    const [near, next] = plates.map(([a, b]) => Math.hypot(a - i, b - j)).sort((a, b) => a - b), edge = next - near, light = (-u - v) / 60;
    x.fillStyle = r > 26.8 ? K : edge < 2 ? PALE : edge < 3.5 ? GOLD : edge < 5.5 ? LAVA : edge < 7 ? FIRE : shade('#54434b', edge < 9 ? 0.3 + light * 0.4 : light * 0.75);
    x.fillRect(i, j, 1, 1);
  }
  return c;
}
