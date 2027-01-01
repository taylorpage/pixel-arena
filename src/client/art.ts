// All the art. Icons are written as text; everything in the game world is drawn from small blocks of color.
import type { Gear, Rarity } from '../shared/items.js';
import { MAP, T } from '../shared/rules.js';

// Pictures have DETAIL pixels for each pixel of the game world, which itself stays 240 x 176.
export const DETAIL = 2;
const K = '#1d1024', TILE = T * DETAIL;
const PAL: Record<string, string> = { k: K, r: '#d8483c' };
const TEAM = ['#d8483c', '#4793cf'], HAIR = ['#8a4a30', '#d9b25c'], SKIN = '#f2bd90';

// Used wherever an item's rarity shows. Not the pale green of bonuses, nor the red of gear that can still be lost.
export const RARITY_COLORS: Record<Rarity, string> = { common: '#b9b3bd', uncommon: '#52d653', rare: '#4f9dff', epic: '#c77dff', legendary: '#ff9f2e' };

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d')! };
}
function sprite(rows: string[], pal: Record<string, string>) {
  const { c, x } = canvas(rows[0].length, rows.length);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
// Darker below 0, lighter above. Shadows lean purple and highlights lean cream, like the rest of the palette.
export function shade(color: string, by: number) {
  const to = by < 0 ? [0x2a, 0x12, 0x38] : [0xff, 0xf4, 0xdc], k = Math.abs(by);
  return '#' + to.map((t, i) => Math.round(parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join('');
}
// A small grid to draw on with blocks of color. finish() puts a dark outline around whatever was drawn.
export function pen(w: number, h: number, top = 0) { // top: empty rows above y = 0
  h += top;
  const grid = Array.from({ length: h }, () => Array<string>(w).fill(''));
  const R = (c: string, x: number, y: number, rw: number, rh = 1) => {
    y += top;
    for (let j = Math.max(0, y); j < Math.min(h, y + rh); j++) for (let i = Math.max(0, x); i < Math.min(w, x + rw); i++) grid[j][i] = c;
  };
  const M = (c: string, x: number, y: number, rw: number, rh = 1) => { R(c, x, y, rw, rh); R(c, w - x - rw, y, rw, rh); }; // and its mirror image
  const finish = (flipped = false, outline = K) => {
    const { c, x } = canvas(w, h), at = (i: number, j: number) => grid[j]?.[i];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const color = grid[j][i] || (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1) ? outline : '');
      if (color) { x.fillStyle = color; x.fillRect(flipped ? w - 1 - i : i, j, 1, 1); }
    }
    return c;
  };
  return { R, M, finish };
}

// An oval. cx, cy: its middle.
export function blob(R: ReturnType<typeof pen>['R'], color: string, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.ceil(cy - ry); y < cy + ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - cy) / ry) ** 2)));
    if (w) R(color, Math.round(cx) - w, y, 2 * w);
  }
}

export function room(map = MAP) {
  const { c, x } = canvas(map[0].length * TILE, map.length * TILE);
  const near = [-1, 0, 1], floor = (i: number, j: number) => map[j]?.[i] === '.';
  const R = (col: string, a: number, b: number, w: number, h: number) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  R('#1b0e20', 0, 0, c.width, c.height); // solid rock, away from any floor
  map.forEach((row, j) => [...row].forEach((ch, i) => {
    const a = i * TILE, b = j * TILE, v = (i * 7 + j * 13 + i * j * 3) % 11;
    if (ch === '.') {
      R(v % 3 ? '#4c7f7b' : '#4a7b78', a, b, 32, 32);
      R('#568a84', a, b, 31, 1); R('#568a84', a, b, 1, 31); R('#3d6a69', a, b + 31, 32, 1); R('#3d6a69', a + 31, b, 1, 32);
      if (v < 3) { R('#5b9089', a + 7, b + 9, 7, 1); R('#5b9089', a + 9, b + 10, 3, 1); R('#437370', a + 18, b + 21, 8, 1); R('#437370', a + 20, b + 22, 3, 1); }
      if (v === 5) { R('#3d6a69', a + 20, b, 1, 6); R('#3d6a69', a + 19, b + 6, 1, 5); R('#3d6a69', a + 17, b + 11, 2, 1); R('#3d6a69', a + 20, b + 9, 4, 1); } // a crack
      if (v === 8) { R('#5c9a6c', a + 3, b + 26, 6, 3); R('#5c9a6c', a + 5, b + 24, 3, 2); R('#74b37c', a + 5, b + 25, 2, 1); R('#74b37c', a + 4, b + 27, 1, 1); } // moss
      if (map[j - 1]?.[i] === '#') { R('#2f5356', a, b, 32, 7); R('#3a6263', a, b + 7, 32, 3); }
      if (row[i - 1] === '#') { R('#36605f', a, b, 5, 32); R('#407070', a + 5, b, 2, 32); }
    } else if (near.some(dy => near.some(dx => floor(i + dx, j + dy)))) {
      R('#5a3049', a, b, 32, 32); // mortar, then bricks: each has a light top edge and a dark bottom one
      const brick = (bx: number, by: number, w: number, tone: number) => {
        const color = ['#7d4a63', '#754560', '#855069'][tone % 3];
        R(color, a + bx, b + by, w, 13); R(shade(color, 0.18), a + bx, b + by, w, 2); R(shade(color, -0.22), a + bx, b + by + 11, w, 2);
      };
      const cut = j % 2 ? 9 : 21;
      brick(0, 1, cut, v); brick(cut + 2, 1, 30 - cut, v + 1); brick(0, 17, 30 - cut, v + 2); brick(32 - cut, 17, cut, v);
      if (v === 4) { R('#96607a', a + 5, b + 6, 3, 1); R('#5a3049', a + 22, b + 23, 4, 1); }
      if (floor(i, j - 1) && floor(i, j + 1) && floor(i - 1, j) && floor(i + 1, j)) // a pillar
        { R('#b07a90', a, b, 32, 5); R('#c99aad', a, b, 32, 1); R('#40203a', a, b + 27, 32, 5); }
    }
  }));
  return c;
}

// Stairs down, two tiles wide, which mark the way out of a dungeon.
export function stairs() {
  const { R, finish } = pen(64, 64);
  R('#8b6f86', 8, 8, 48, 48); R('#a88ca2', 8, 8, 48, 2); R('#5a3b4f', 8, 54, 48, 2); R(K, 12, 12, 40, 40);
  ['#f3e3c3', '#d9c3c0', '#b096a8', '#806a80', '#54405a'].forEach((color, i) => {
    R(color, 13 + i, 13 + i * 8, 38 - i * 2, 6); R(shade(color, 0.4), 13 + i, 13 + i * 8, 38 - i * 2, 1); R(shade(color, -0.35), 13 + i, 18 + i * 8, 38 - i * 2, 1);
  });
  return finish();
}

export function chest(opened: boolean) {
  const { R, M, finish } = pen(32, 26), wood = '#b5723c', gold = '#f0c84e';
  R(wood, 3, 13, 26, 11); R(shade(wood, -0.3), 3, 21, 26, 3); R(shade(wood, -0.18), 3, 17, 26, 1); // the box
  if (opened) {
    R(shade(wood, -0.15), 3, 2, 26, 6); R(shade(wood, 0.15), 4, 1, 24, 2); R(shade(wood, -0.4), 3, 7, 26, 1);
    R('#38203a', 4, 8, 24, 6); R('#21122a', 4, 8, 24, 2);
  } else {
    R(wood, 3, 5, 26, 7); R(shade(wood, 0.12), 4, 3, 24, 4); R(shade(wood, 0.35), 5, 3, 22, 1); R(K, 3, 12, 26, 1);
  }
  for (const [y, h] of opened ? [[1, 7], [14, 10]] : [[3, 9], [13, 11]]) { M(gold, 6, y, 3, h); M(shade(gold, 0.5), 6, y, 1, h); M(shade(gold, -0.35), 8, y, 1, h); }
  if (opened) R(gold, 14, 14, 4, 3);
  else { R(K, 12, 9, 8, 9); R(gold, 13, 10, 6, 7); R(shade(gold, 0.5), 13, 10, 6, 1); R(K, 15, 12, 2, 3); }
  return finish();
}

// Three pictures: from the front, from behind (no eyes), and white for the moment it is hit.
// What a cut bush can leave on the ground.
export function drop(kind: 'heart' | 'coin' | 'key') {
  if (kind === 'key') { // to the castle's door
    const { R, finish } = pen(24, 16), gold = '#f0c84e', dark = shade(gold, -0.35);
    for (const [y, x, w] of [[2, 4, 5], [3, 2, 9], [4, 2, 9], [5, 1, 11], [6, 1, 11], [7, 1, 11], [8, 2, 9], [9, 2, 9], [10, 4, 5]]) R(gold, x, y, w);
    R('', 5, 5, 3, 3); R('#fff0b0', 3, 3, 4, 1); R('#fff0b0', 2, 4, 1, 3); R(dark, 4, 10, 5, 1); R(dark, 9, 8, 2, 1); // its ring
    R(gold, 12, 5, 10, 3); R('#fff0b0', 12, 5, 10, 1); R(dark, 12, 7, 10, 1); for (const [x, h] of [[16, 3], [20, 5]]) { R(gold, x, 8, 2, h); R(dark, x + 1, 8, 1, h); }
    return finish();
  }
  const { R, finish } = pen(16, 16), color = kind === 'heart' ? '#e2503f' : '#f0c84e', light = shade(color, 0.55), dark = shade(color, -0.35);
  if (kind === 'heart') {
    for (const [y, x, w] of [[3, 3, 4], [3, 9, 4], [4, 2, 12], [5, 2, 12], [6, 2, 12], [7, 3, 10], [8, 4, 8], [9, 5, 6], [10, 6, 4], [11, 7, 2]]) { R(color, x, y, w); R(dark, x + w - 1, y, 1); }
    R(light, 4, 4, 2, 2); R(light, 3, 5, 1, 2);
  } else {
    for (const [y, x, w] of [[2, 5, 6], [3, 4, 8], [4, 3, 10], [5, 3, 10], [6, 3, 10], [7, 3, 10], [8, 3, 10], [9, 3, 10], [10, 3, 10], [11, 4, 8], [12, 5, 6]]) { R(color, x, y, w); R(dark, x + w - 2, y, 2); }
    R(light, 5, 3, 4); R(light, 4, 4, 1, 6); R(dark, 7, 5, 2, 5); R(light, 7, 5, 1, 5);
  }
  return finish();
}

export function beetleFrames(): [string, HTMLCanvasElement][] {
  const draw = (back: boolean, only?: string) => {
    const { R, M, finish } = pen(34, 26), is = (c: string) => only ?? c, shell = '#6a4aa3';
    for (const [y, w] of [[8, 5], [13, 6], [18, 5]]) { M(is('#33224f'), 7 - w, y, w + 1, 2); M(is('#33224f'), 7 - w, y + 1, 2, 3); } // legs
    [10, 14, 18, 20, 22, 22, 24, 24, 24, 24, 24, 24, 22, 22].forEach((w, i) => R(is(shade(shell, i > 10 ? -0.25 : 0)), 17 - w / 2, 2 + i, w)); // shell
    R(is('#a57ae0'), 10, 4, 6, 2); R(is('#a57ae0'), 8, 6, 5, 3); R(is('#c9a8f2'), 10, 5, 3, 1); R(is('#c9a8f2'), 8, 7, 2, 1);
    M(is('#543a86'), 8, 11, 3, 3); M(is('#543a86'), 12, 8, 2, 2);
    R(is('#33224f'), 16, 2, 2, 14); R(is('#33224f'), 6, 15, 22, 1);
    if (back) { R(is(shade(shell, -0.25)), 7, 16, 20, 4); R(is(shade(shell, -0.4)), 9, 20, 16, 2); R(is('#33224f'), 16, 16, 2, 6); }
    else {
      R(is('#412c6b'), 6, 16, 22, 5); R(is('#412c6b'), 8, 21, 18, 2); R(is('#574089'), 8, 16, 18, 1);
      M(is('#f8e26a'), 8, 17, 4, 3); M(is('#fff6c9'), 8, 17, 2, 1); M(is(K), 10, 18, 2, 2);
    }
    return finish();
  };
  return [['front', draw(false)], ['back', draw(true)], ['white', draw(false, '#ffffff')]];
}

// The same picture, all in white, for the moment it is hit.
const white = (from: HTMLCanvasElement) => {
  const { c, x } = canvas(from.width, from.height);
  x.drawImage(from, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
  return c;
};

// The other monsters of the forest, facing right. Frames 0 and 1: walking. 2: about to attack.
export const FORESTER = { w: 44, h: 40, y: 28 }; // y: the row on the middle of its body
export function foresterFrames(): [string, HTMLCanvasElement][] {
  const sporeling = (f: number) => {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), red = '#d8483c', skin = '#f0dfc0', y = f === 2 ? 3 : f; // it crouches before a hop
    R('#cbb994', 14 - f, 33, 6, 3); R('#cbb994', 24 + (f === 1 ? 1 : 0), 33, 6, 3); // feet
    R(skin, 15, 20 + y, 14, 14 - y); R(shade(skin, 0.4), 16, 20 + y, 3, 11 - y); R(shade(skin, -0.25), 26, 20 + y, 3, 14 - y);
    [10, 16, 20, 24, 26, 28, 28, 28, 26].forEach((w, k) => R(shade(red, k > 6 ? -0.35 : k < 2 ? 0.2 : 0), 22 - w / 2, 11 + y + k, w)); // the cap
    for (const [a, b, w, h] of [[13, 14, 5, 3], [22, 12, 4, 2], [27, 15, 5, 3], [19, 17, 3, 1]]) R('#fff4dc', a, b + y, w, h);
    R(K, 20, 24 + y, 2, 3); R(K, 26, 24 + y, 2, 3); R('#ffffff', 20, 24 + y, 1, 1); R('#ffffff', 26, 24 + y, 1, 1);
    R(shade(K, 0.1), 19, 22 + y, 3, 1); R(shade(K, 0.1), 26, 22 + y, 3, 1); R('#a85a4a', 22, 29 + y, 4, 1); // a cross little face
    return finish();
  };
  const wolf = (f: number) => {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), fur = '#7c8296', dark = shade(fur, -0.38), pale = '#c3c6d2', low = f === 2 ? 3 : 0;
    for (const [x, far] of [[10, 1], [27, 1], [7, 0], [24, 0]]) { const step = f === 1 ? (far ? -2 : 2) : f === 2 ? 1 : 0; R(far ? dark : fur, x + step, 26, 4, 10); R(far ? dark : pale, x + step, 34, 5, 2); }
    [[0, 15, 5], [1, 14, 7], [2, 15, 8], [4, 17, 6]].forEach(([x, y, h]) => R(x > 1 ? fur : dark, x, y + low, 3, h)); // tail
    R(fur, 5, 17 + low, 26, 11); R(shade(fur, 0.2), 7, 17 + low, 22, 2); R(dark, 6, 15 + low, 18, 2); R(pale, 9, 26 + low, 18, 2);
    for (let x = 7; x < 24; x += 4) R(dark, x, 14 + low, 2, 2); // raised fur
    R(fur, 25, 11 + low, 13, 12); R(shade(fur, 0.2), 27, 11 + low, 9, 2); R(pale, 32, 18 + low, 10, 5); R(K, 40, 17 + low, 3, 3);
    R(fur, 26, 6 + low, 4, 6); R(fur, 33, 6 + low, 4, 6); R('#d99a9a', 27, 8 + low, 2, 3); // ears
    R('#ffd23f', 33, 14 + low, 4, 2); R(K, 35, 14 + low, 1, 2); R(dark, 32, 13 + low, 5, 1);
    if (f === 2) { R('#7a2430', 34, 23 + low, 7, 3); for (const x of [34, 37, 40]) R('#ffffff', x, 23 + low, 1, 2); } else R(dark, 34, 22 + low, 7, 1);
    return finish();
  };
  const stumpling = (f: number) => {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), bark = '#77503a', wood = '#dcae7c', up = f === 2 ? 11 : 0;
    R(shade(bark, -0.3), 12 - (f === 1 ? 2 : 0), 32, 7, 5); R(shade(bark, -0.3), 25 + (f === 1 ? 2 : 0), 32, 7, 5); // roots for feet
    R(bark, 10, 11, 24, 23); R(shade(bark, 0.2), 11, 12, 3, 21); R(shade(bark, -0.35), 29, 11, 5, 23);
    for (const [x, y, h] of [[16, 14, 5], [21, 28, 5], [26, 13, 4], [17, 27, 6]]) R(shade(bark, -0.35), x, y, 1, h);
    [16, 22, 24, 24, 22, 16].forEach((w, k) => R(wood, 22 - w / 2, 7 + k, w)); R(shade(wood, -0.25), 16, 9, 12, 2); R(wood, 18, 9, 8, 1); // its rings
    for (const side of [0, 1]) { const x = side ? 34 : 5; R(bark, x, 20 - up, 5, 5); R(shade(bark, -0.25), side ? 37 : 3, 22 - up, 4, 10); R(shade(bark, 0.1), side ? 36 : 2, 31 - up, 6, 4); } // arms
    R('#241018', 14, 18, 6, 5); R('#241018', 24, 18, 6, 5); R('#ffb03a', 15, 19, 4, 3); R('#ffb03a', 25, 19, 4, 3); R('#fff0b0', 16, 20, 2, 1); R('#fff0b0', 26, 20, 2, 1);
    R('#241018', 16, 26, 12, 3); for (const x of [18, 22, 26]) R(wood, x, 26, 1, 1);
    R('#4f8a44', 9, 9, 7, 3); R('#79b45a', 10, 8, 5, 1); R('#4f8a44', 10, 12, 2, 4); R('#4f8a44', 30, 3, 2, 6); R('#79b45a', 31, 2, 5, 3); R('#79b45a', 27, 4, 4, 2); // moss and a young twig
    return finish();
  };
  const bat = (f: number) => {
    const { R, M, finish } = pen(FORESTER.w, FORESTER.h), fur = '#6b4a86', wing = '#a24f78', up = f === 1 ? 6 : f === 2 ? -5 : 0;
    for (let k = 0; k < 15; k++) { // its wings: up, level, or folded down before it dives
      const y = 18 + Math.round((up * k) / 14) - Math.round(Math.sin((k / 14) * 3.1) * 3), h = 10 - (k >> 1) + (k % 5 === 0 ? 3 : 0);
      M(wing, 16 - k, y, 1, h); M(shade(wing, 0.25), 16 - k, y, 1, 2); if (k % 5 === 0) M(shade(wing, -0.4), 16 - k, y, 1, h);
    }
    for (const [y, w] of [[14, 10], [15, 12], [16, 14], [17, 14], [18, 14], [19, 14], [20, 14], [21, 14], [22, 12], [23, 12], [24, 10], [25, 8], [26, 6]]) { R(fur, 22 - w / 2, y, w); R(shade(fur, -0.3), 22 + w / 2 - 3, y, 3); }
    M(fur, 15, 9, 4, 6); M('#e09ab0', 16, 11, 2, 3); R(shade(fur, 0.25), 18, 15, 7, 1); // ears
    M('#ffe14a', 17, 17, 3, 3); M(K, 18, 18, 1, 2); R('#3a1830', 19, 22, 6, 2); M('#ffffff', 19, 22, 1, 3);
    M(shade(fur, -0.3), 18, 27, 2, 2);
    return finish();
  };
  const spider = (f: number) => {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), body = '#8e3b46', leg = '#5d2636', mark = '#ffb347', low = f === 2 ? 3 : 0;
    for (const [k, x] of [10, 16, 26, 32].entries()) for (const near of [0, 1]) { // eight bent legs
      const out = k < 2 ? -1 : 1, step = f === 1 ? ((k + near) % 2 ? 2 : -2) : 0, knee = x + out * 5 + step, foot = knee + out * (near ? 3 : 5), top = 15 + low + near * 3;
      for (let t = 0; t < 6; t++) R(near ? leg : shade(leg, -0.3), Math.round(x + ((knee - x) * t) / 5), 24 + low - Math.round(((24 + low - top) * t) / 5), 2, 2);
      for (let t = 0; t < 8; t++) R(near ? leg : shade(leg, -0.3), Math.round(knee + ((foot - knee) * t) / 7), Math.round(top + ((35 - top) * t) / 7), 2, 2);
    }
    for (const [y, w] of [[13, 10], [14, 14], [15, 18], [16, 20], [17, 20], [18, 22], [19, 22], [20, 22], [21, 22], [22, 20], [23, 20], [24, 18], [25, 14], [26, 10]]) { R(body, 17 - w / 2, y + low, w); R(shade(body, -0.35), 17 + w / 2 - 5, y + low, 5); }
    R(shade(body, 0.3), 11, 15 + low, 6, 2); R(mark, 13, 18 + low, 8, 2); R(mark, 15, 20 + low, 4, 2); R(mark, 13, 22 + low, 8, 2); // an hourglass
    R(shade(body, -0.15), 26, 19 + low, 11, 9); R(shade(body, 0.15), 27, 19 + low, 8, 1);
    R('#fff6c9', 31, 21 + low, 3, 3); R('#fff6c9', 35, 22 + low, 2, 2); R(K, 33, 22 + low, 1, 2); R(K, 36, 22 + low, 1, 1); R('#fff6c9', 29, 20 + low, 1, 1);
    R('#ffffff', 32, 28 + low, 2, f === 2 ? 4 : 2); R('#ffffff', 35, 27 + low, 2, f === 2 ? 4 : 2); // fangs
    return finish();
  };
  const boar = (f: number) => {
    const { R, finish } = pen(FORESTER.w, FORESTER.h), fur = '#94603c', dark = shade(fur, -0.4), low = f === 2 ? 3 : 0;
    for (const [x, far] of [[9, 1], [25, 1], [6, 0], [22, 0]]) { const step = f === 1 ? (far ? -2 : 2) : 0; R(far ? dark : shade(fur, -0.15), x + step, 28, 5, 6); R('#3a2430', x + step, 34, 5, 2); }
    [16, 22, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 28, 26, 22].forEach((w, k) => R(k > 11 ? shade(fur, -0.25) : fur, 18 - w / 2, 15 + low + k, w)); // a round body
    R(shade(fur, 0.22), 8, 17 + low, 16, 2);
    for (let x = 7; x < 30; x += 3) R('#4a2c2a', x, 11 + low + Math.abs(x - 19) / 5 | 0, 2, 6); // bristles
    R(fur, 27, 16 + low, 10, 13); R(shade(fur, 0.2), 28, 16 + low, 7, 2); R('#d98f86', 36, 21 + low, 5, 7); R('#7a3f44', 38, 23 + low, 1, 3); R('#7a3f44', 40, 23 + low, 1, 3); // its snout
    R(dark, 27, 12 + low, 5, 5); R('#ffdf6b', 32, 19 + low, 3, 2); R(K, 34, 19 + low, 1, 2); R(dark, 31, 18 + low, 5, 1);
    for (const [x, y, w, h] of [[34, 26, 5, 2], [37, 21, 2, 6], [38, 20, 2, 2]]) R('#fff4dc', x, y + low, w, h); // a tusk
    R(dark, 1, 19 + low, 3, 2); R(dark, 0, 16 + low, 2, 4);
    return finish();
  };
  const bear = (f: number) => { // it stands up, and lifts its paws before a blow
    const { R, M, finish } = pen(FORESTER.w, FORESTER.h), fur = '#5f4337', light = '#a67c5b', up = f === 2, step = f === 1 ? 1 : 0;
    R(shade(fur, -0.25), 11 - step, 33, 9, 4); R(shade(fur, -0.25), 24 + step, 33, 9, 4);
    [16, 20, 24, 26, 26, 28, 28, 28, 28, 28, 28, 28, 26, 26, 24, 22].forEach((w, k) => { R(fur, 22 - w / 2, 18 + k, w); R(shade(fur, -0.35), 22 + w / 2 - 5, 18 + k, 5); R(shade(fur, 0.18), 22 - w / 2, 18 + k, 2); });
    R(fur, 14, 14, 16, 5); // its neck
    [8, 12, 14, 14, 14, 12, 8].forEach((w, k) => R(light, 22 - w / 2, 23 + k, w)); // its belly
    M(fur, 11, 1, 6, 5); M(light, 12, 2, 3, 3);
    [16, 20, 22, 22, 22, 22, 22, 22, 22, 20, 18, 14].forEach((w, k) => { R(fur, 22 - w / 2, 4 + k, w); R(shade(fur, -0.35), 22 + w / 2 - 4, 4 + k, 4); });
    R(shade(fur, 0.2), 14, 5, 12, 1); R(light, 17, 10, 11, 6); R(K, 20, 10, 5, 3);
    M('#ffdf6b', 14, 8, 3, 2); M(K, 15, 8, 1, 2); M(shade(fur, -0.5), 13, 7, 5, 1);
    if (up) { R('#7a2430', 19, 14, 7, 3); R('#ffffff', 19, 14, 1, 2); R('#ffffff', 25, 14, 1, 2); } else R('#3a2430', 20, 14, 5, 1);
    for (const side of [0, 1]) {
      const x = side ? 34 : 4, y = up ? 5 : 20 + (side ? step : -step), c = side ? shade(fur, -0.2) : fur;
      R(c, x, y, 7, up ? 18 : 12); for (const k of [0, 2, 4]) R('#fff4dc', x + 1 + k, up ? y - 2 : y + 12, 1, 3); // claws
    }
    return finish();
  };
  return Object.entries({ sporeling, wolf, bat, spider, boar, bear, stumpling }).flatMap(([kind, draw]) => [0, 1, 2].flatMap(f => {
    const c = draw(f);
    return [[`${kind}-${f}`, c], [`${kind}-${f}-white`, white(c)]] as [string, HTMLCanvasElement][];
  }));
}

// A skeleton with a rusty sword, facing right. 0 and 1: walking. up: about to swing. cut: after it. x, y: the point between its feet and its middle.
export const SKELETON_ART = { w: 84, h: 72, x: 42, y: 56 };
export function skeletonFrames(): [string, HTMLCanvasElement][] {
  const bone = '#d8cfb2', dim = shade(bone, -0.28), lit = shade(bone, 0.45), rust = '#9a6a4c', steel = '#8f8a92', cloth = '#46505c';
  const shifted = () => { const { R, finish } = pen(SKELETON_ART.w, SKELETON_ART.h); return { R: (c: string, x: number, y: number, w: number, h = 1) => R(c, x + 12, y + 12, w, h), finish }; }; // with space for the sword
  const draw = (pose: string) => {
    const { R, finish } = shifted(), step = pose === '1' ? 2 : 0, lean = pose === 'cut' ? 3 : pose === 'up' ? -2 : 0, bob = pose === '1' ? 1 : 0;
    const limb = (c: string, x0: number, y0: number, x1: number, y1: number, w = 3) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) R(c, Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), w, w); };
    const sword = (x: number, y: number, a: number) => { // from its hand, in the direction a
      const dx = Math.cos(a), dy = Math.sin(a);
      for (let k = 2; k < 23; k++) { const px = Math.round(x + dx * k), py = Math.round(y + dy * k); R(k % 7 < 3 ? rust : steel, px, py, k > 19 ? 2 : 3, k > 19 ? 2 : 3); if (k % 7 > 4) R(shade(steel, 0.35), px, py, 1, 1); }
      for (let k = -4; k <= 4; k++) R('#5b4030', Math.round(x + dx * 3 - dy * k), Math.round(y + dy * 3 + dx * k), 2, 2);
    };
    const hip = 36 + bob, top = 20 + bob, cx = 29 + lean;
    limb(dim, 27, hip, 24 + step * 2, 44, 3); limb(dim, 24 + step * 2, 44, 24 + step * 2, 51, 3); R(dim, 23 + step * 2, 51, 7, 3); // the far leg
    limb(bone, 32, hip, 35 - step * 2, 44, 3); limb(bone, 35 - step * 2, 44, 34 - step * 2, 51, 3); R(bone, 33 - step * 2, 51, 8, 3); R(lit, 33 - step * 2, 51, 6, 1);
    limb(dim, cx - 5, top + 4, 19 + lean, top + 11, 3); limb(dim, 19 + lean, top + 11, 23 + lean, top + 17, 3); // the far arm
    R(dim, cx, top, 3, hip - top); // its spine
    for (const [k, w] of [13, 15, 14, 11].entries()) { const y = top + 2 + k * 3; R(bone, cx + 1 - (w >> 1), y, w, 2); R(lit, cx + 1 - (w >> 1), y, 4, 1); R('#2a2026', cx - 3, y + 2, 9, 1); } // ribs
    R(bone, 25, hip - 2, 12, 4); R(dim, 25, hip + 1, 12, 2); // hips, with a rag
    for (const [x, h] of [[25, 8], [28, 11], [31, 7], [34, 10]]) R(x % 2 ? cloth : shade(cloth, -0.2), x, hip + 1, 3, h);
    const hx = cx - 7, hy = 3 + bob; // its head
    [10, 14, 16, 17, 17, 17, 17, 16, 15, 12].forEach((w, k) => { R(bone, hx + 8 - (w >> 1), hy + k, w); R(dim, hx + 8 - (w >> 1), hy + k, 3); });
    R(lit, hx + 5, hy, 8, 2); R('#1b1018', hx + 5, hy + 4, 4, 4); R('#1b1018', hx + 11, hy + 4, 4, 4); R('#7fe0e8', hx + 6, hy + 5, 2, 2); R('#7fe0e8', hx + 12, hy + 5, 2, 2); // cold light in its eyes
    R('#1b1018', hx + 10, hy + 9, 1, 2); R(bone, hx + 5, hy + 10, 10, 5); R(dim, hx + 5, hy + 14, 10, 1); R('#1b1018', hx + 6, hy + 11, 9, pose === 'up' ? 3 : 1); for (const k of [7, 9, 11, 13]) R(lit, hx + k, hy + 11, 1, 2); // teeth
    R('#1b1018', hx + 3, hy + 1, 1, 3); R('#1b1018', hx + 4, hy + 3, 1, 1); // a crack
    const [ex, ey, wx, wy, a] = pose === 'up' ? [cx + 14, top + 1, cx + 13, top - 8, -1.75] : pose === 'cut' ? [cx + 12, top + 7, cx + 18, top + 11, 0.35] : [cx + 9, top + 9, cx + 13, top + 13, -0.95];
    sword(wx + 1, wy + 1, a);
    limb(bone, cx + 7, top + 3, ex, ey, 3); limb(bone, ex, ey, wx, wy, 3); R(lit, wx, wy, 3, 2);
    return finish();
  };
  return ['0', '1', 'up', 'cut'].flatMap(pose => { const c = draw(pose); return [[`skeleton-${pose}`, c], [`skeleton-${pose}-white`, white(c)]] as [string, HTMLCanvasElement][]; });
}

// x, y: the point that stands on his position.
export const KNIGHT_ART = { w: 104, h: 176, x: 52, y: 158 };
// The knight of the castle: black and steel armor, a red cape and plume like the castle's banners, and a sword as tall as he is.
// guard: he leans on it. 0 and 1: walking. up: about to strike. low: after the blow.
export function knightFrames(): [string, HTMLCanvasElement][] {
  const steel = '#8e93a8', iron = '#4b4a63', red = '#a8323e', gold = '#e0b84a', glow = '#ffb03a';
  type Pose = 'guard' | '0' | '1' | 'up' | 'low';
  const draw = (back: boolean, pose: Pose) => {
    const { R, finish } = pen(KNIGHT_ART.w, 124, KNIGHT_ART.h - 124), C = KNIGHT_ART.x, step = pose === '0' ? 2 : pose === '1' ? -2 : 0, o = pose === 'low' ? 6 : 0; // o: he bends down
    const plate = (x: number, y: number, w: number, h: number, c = steel) => { R(c, x, y, w, h); R(shade(c, 0.4), x, y, w, 2); R(shade(c, 0.2), x, y, 3, h); R(shade(c, -0.35), x + w - 4, y, 4, h); R(shade(c, -0.45), x, y + h - 2, w, 2); };
    const blade = (x: number, y: number, h: number, down: boolean) => { // y, h: the blade alone
      const tip = (k: number) => Math.max(0, 4 - k);
      for (let k = 0; k < h; k++) { const e = tip(down ? h - 1 - k : k), w = 9 - 2 * e; R('#c9cedd', x - 4 + e, y + k, w); R('#ffffff', x - 4 + e, y + k, 2); R('#858aa3', x + 1, y + k, Math.max(1, 4 - e)); R('#6c7189', x, y + k, 1); }
      const g = down ? y - 5 : y + h; R(gold, x - 12, g, 25, 5); R(shade(gold, 0.5), x - 12, g, 25, 1); R(shade(gold, -0.35), x - 12, g + 4, 25, 1); // the guard
      const grip = down ? g - 13 : g + 5; R('#5a3040', x - 2, grip, 5, 13); for (const k of [2, 6, 10]) R('#8a4a56', x - 2, grip + k, 5, 1);
      const end = down ? grip - 5 : grip + 13; R(gold, x - 3, end, 7, 5); R('#e2503f', x - 1, end + 1, 3, 3);
    };
    const cape = (from: number, to: number) => { for (let y = from; y < to; y++) { const w = 2 * Math.round(21 + (y - from) * 0.22); R(red, C - w / 2 + (y > 80 ? step : 0), y, w); R(shade(red, -0.35), C + w / 2 - 7 + (y > 80 ? step : 0), y, 7); R(shade(red, 0.18), C - w / 2 + 1 + (y > 80 ? step : 0), y, 3); } };
    if (!back) cape(48 + o, 106);
    // Legs and iron shoes
    for (const side of [0, 1]) {
      const x = side ? C + 3 : C - 19, lift = (side ? -step : step) > 0 ? 4 : 0;
      plate(x + 1, 84 + o, 15, 20 - lift - o, iron); plate(x, 88 + o / 2, 17, 8 - lift / 2, steel); // thigh, knee
      R(shade(iron, -0.1), x - 2, 104 - lift, 20, 8); R(shade(iron, 0.35), x - 1, 104 - lift, 17, 2); R(shade(iron, -0.5), x - 2, 110 - lift, 20, 2);
    }
    // Skirt of plates, belt, chest
    for (let k = 0; k < 3; k++) plate(C - 19 - k, 74 + o + k * 5, 38 + 2 * k, 6, k % 2 ? steel : shade(steel, -0.15));
    for (let y = 44; y < 74; y++) { const w = 2 * Math.round(21 - Math.max(0, y - 56) * 0.2); R(steel, C - w / 2, y + o, w); R(shade(steel, 0.3), C - w / 2, y + o, 4); R(shade(steel, -0.35), C + w / 2 - 9, y + o, 9); }
    R(iron, C - 19, 72 + o, 38, 5); R(gold, C - 5, 71 + o, 10, 7); R(shade(gold, 0.5), C - 5, 71 + o, 10, 1); R(shade(gold, -0.4), C - 2, 73 + o, 4, 3);
    if (!back) { // a red cloth with the castle's crown on it
      R(red, C - 9, 48 + o, 18, 23); R(shade(red, 0.2), C - 9, 48 + o, 2, 23); R(shade(red, -0.3), C + 6, 48 + o, 3, 23);
      R(red, C - 8, 78 + o, 16, 17); R(shade(red, -0.3), C + 5, 78 + o, 3, 17); for (let k = 0; k < 8; k++) R(red, C - 8 + k, 95 + o, 16 - 2 * k > 0 ? 1 : 0, 8 - k), R(shade(red, -0.3), C + 7 - k, 95 + o, 1, 8 - k);
      R(gold, C - 6, 59 + o, 12, 5); for (const k of [-6, -1, 4]) R(gold, C + k, 54 + o, 2, 6); R('#fff0b0', C - 6, 59 + o, 12, 1);
    }
    if (back) { cape(44 + o, 106); for (const x of [-12, -2, 9]) R(shade(red, -0.25), C + x, 58 + o, 2, 46 - o); R(gold, C - 20, 44 + o, 40, 3); }
    // Arms
    const hands: Record<Pose, [number, number][]> = { guard: [[C - 7, 62], [C + 1, 58]], 0: [[16, 72], [86, 72]], 1: [[16, 72], [86, 72]], up: [[C - 8, 9], [C + 1, 4]], low: [[C - 7, 76], [C + 1, 72]] };
    const arm = (side: number) => {
      const [hx, hy] = hands[pose][side], sx = side ? C + 22 : C - 30, sy = 50 + o, n = 14;
      for (let k = 0; k <= n; k++) { const bend = Math.sin((k / n) * Math.PI) * (pose === '0' || pose === '1' ? 1 : 6) * (side ? 1 : -1); const c = k > 7 ? steel : iron; R(side ? shade(c, -0.2) : c, Math.round(sx + ((hx - sx) * k) / n + bend), Math.round(sy + ((hy - sy) * k) / n), 9, 9); }
      R(iron, hx, hy, 9, 9); R(shade(iron, 0.35), hx, hy, 9, 2); R(shade(iron, -0.4), hx, hy + 7, 9, 2);
    };
    const sword = () => { if (pose === 'guard') blade(C + 1, 74, 38, true); else if (pose === 'low') blade(C + 1, 90, 30, true); else if (pose === 'up') blade(C + 1, -48, 48, false); else blade(90, 22, 48, false); };
    const shoulders = () => { for (const side of [0, 1]) { const x = side ? C + 15 : C - 33; [10, 14, 17, 18, 18, 18, 18, 18, 18, 18, 18, 16].forEach((w, k) => { const c = side ? shade(steel, -0.15) : steel; R(c, x + 9 - (w >> 1), 40 + o + k, w); R(shade(c, k < 3 ? 0.4 : 0.15), x + 9 - (w >> 1), 40 + o + k, 5); R(shade(c, -0.35), x + 5 + (w >> 1), 40 + o + k, 4); }); R(gold, x + 1, 51 + o, 17, 2); R(shade(steel, 0.5), x + 8, 35 + o, 3, 6); R(steel, x + 7, 38 + o, 5, 3); } }; // with a spike
    const head = () => {
      const h = 14 + o;
      for (const [x, y, w, n] of [[-3, -9, 9, 5], [0, -12, 12, 5], [6, -10, 13, 6], [13, -6, 9, 9], [17, 2, 6, 10], [18, 11, 4, 6]]) { R(red, C + x, h + y, w, n); R(shade(red, 0.25), C + x, h + y, w, 2); R(shade(red, -0.3), C + x + w - 2, h + y + 2, 2, n - 2); } // plume
      [12, 18, 22, 24, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 26, 24, 24, 22, 20, 18, 14].forEach((w, k) => { R(steel, C - w / 2, h + k, w); R(shade(steel, 0.35), C - w / 2, h + k, 4); R(shade(steel, -0.35), C + w / 2 - 6, h + k, 6); });
      R(shade(steel, 0.5), C - 1, h - 3, 3, 9); R(shade(steel, -0.3), C - 13, h + 8, 26, 1);
      if (back) { R(shade(steel, -0.3), C - 1, h + 9, 2, 14); R(iron, C - 9, h + 21, 18, 4); return; }
      R('#15101f', C - 11, h + 10, 22, 4); R('#15101f', C - 2, h + 10, 4, 12); // a cross of darkness, and his eyes in it
      for (const x of [-8, 4]) { R(glow, C + x, h + 11, 4, 2); R('#fff0b0', C + x + 1, h + 11, 2, 1); }
      for (const x of [-8, -5, 4, 7]) R('#15101f', C + x, h + 17, 1, 4); // air holes
      R(gold, C - 11, h + 9, 22, 1); R(iron, C - 10, h + 23, 20, 3);
    };
    if (back) { sword(); arm(0); arm(1); shoulders(); head(); if (pose === 'up') arm(0), arm(1); }
    else if (pose === 'up') { shoulders(); head(); sword(); arm(0); arm(1); }
    else { head(); sword(); arm(0); arm(1); shoulders(); }
    return finish();
  };
  return [false, true].flatMap(back => (['guard', '0', '1', 'up', 'low'] as const).flatMap(pose => {
    const c = draw(back, pose), key = `knight-${back ? 'back' : 'front'}-${pose}`;
    return [[key, c], [`${key}-white`, white(c)]] as [string, HTMLCanvasElement][];
  }));
}

const SWORD = [
  '.........kkk', '........kwwk', '.......kwwgk', '......kwwgk.', '.....kwwgk..', '....kwwgk...',
  '.kkkwwgk....', '.kykwgk.....', '..kykk......', '.khkyk......', 'khk.kk......', 'kk..........',
];
const SHIELD = [
  '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwggggggwk.', '.kwggrrggwk.', '.kwggrrggwk.', '.kwgrrrrgwk.',
  '.kwgrrrrgwk.', '.kwggrrggwk.', '..kwgrrgwk..', '...kwggwk...', '....kwwk....', '.....kk.....',
];
const ARMOR = [
  '.kkk....kkk.', 'kwwwkkkkwwwk', 'kwggwwwwggwk', 'kwggggggggwk', '.kkwggggwkk.', '..kwggggwk..',
  '..kwggggwk..', '..krrrrrrk..', '..kwggggwk..', '..kwggggwk..', '..kwwwwwwk..', '..kkkkkkkk..',
];
const HELM = [
  '....kkkk....', '..kkwwwwkk..', '.kwwwwwwggk.', '.kwwwwwgggk.', 'kwwwwwggggk.', 'kwwkkkkkkggk',
  'kwwkrrrrkggk', 'kwgk....kggk', 'kwgk....kggk', 'kwgk....kggk', '.kkk....kkk.', '............',
];
const GLOVES = [
  '.kkkk..kkkk.', 'kwggk..kggwk', 'kwggk..kggwk', 'krrrk..krrrk', 'kwggkkkkggwk', 'kwgggkkgggwk',
  'kwggwkkwggwk', 'kwggwkkwggwk', 'kwgggkkgggwk', '.kggk..kggk.', '..kk....kk..', '............',
];
const BOOTS = [
  '.kkkk..kkkk.', '.kwgk..kwgk.', '.krrk..krrk.', '.kwgk..kwgk.', '.kwgk..kwgk.', '.kwgkk.kwgkk',
  '.kwgggkkwggk', '.kwggggkwggk', '.kkkkkkkkkkk', '............', '............', '............',
];
const RING = [
  '....kkkk....', '...krrrrk...', '...krrrrk...', '....krrk....', '..kkwwwwkk..', '.kwwkkkkggk.',
  '.kwk....kgk.', '.kwk....kgk.', '.kwk....kgk.', '.kwwkkkkggk.', '..kkggggkk..', '....kkkk....',
];
const AMULET = [
  '.kk......kk.', '.kwk....kwk.', '.kwk....kwk.', '..kwk..kwk..', '..kwk..kwk..', '...kwkkwk...',
  '....kggk....', '...kgrrgk...', '..kgrrrrgk..', '...kgrrgk...', '....kggk....', '.....kk.....',
];
const CRYSTAL = [
  '.....kk.....', '....kwwk....', '...kwwggk...', '..kwwwggrk..', '..kwwgggrk..', '..kwwgggrk..',
  '..kwwgggrk..', '..kwggggrk..', '..kwgggrrk..', '...kwggrk...', '....kgrk....', '.....kk.....',
];
const FEATHER = [
  '........kkk.', '......kkwwk.', '.....kwwrwk.', '....kwwrwgk.', '...kwwrwgk..', '...kwrwwgk..',
  '..kwwrwgk...', '..kwrwggk...', '..krwggk....', '..krkkk.....', '.krk........', '.kk.........',
];
const HAT = [
  '......kkk...', '.....kwgkk..', '....kwggk...', '....kwggk...', '...kwgggk...', '...kwggggk..',
  '..kwgggggk..', '..krrrrrrk..', '.kkrrrrrrkk.', 'kwwwggggggwk', '.kkkkkkkkkk.', '............',
];
const CROWN = [
  '............', '............', '.kk..kk..kk.', 'kwk.kwwk.kwk', 'kwgkkwgkkwgk', 'kwggwggwgggk',
  'kwgggggggggk', 'kwgrggrggrgk', 'kwgggggggggk', 'kggggggggggk', '.kkkkkkkkkk.', '............',
];
const FANG = [
  '.kk......kk.', '.krk....krk.', '..krk..krk..', '...krkkrk...', '....kkkk....', '...kggggk...',
  '...kwwggk...', '...kwwggk...', '....kwgk....', '....kwgk....', '.....kk.....', '............',
];
const COIN = [
  '...kkkkkk...', '..kwwwwggk..', '.kwggggggrk.', 'kwggkkkkggrk', 'kwgkwwwwkgrk', 'kwgkwwggkgrk',
  'kwgkwgggkgrk', 'kwgkggggkgrk', 'kwggkkkkggrk', '.kwggggggrk.', '..kgrrrrrk..', '...kkkkkk...',
];
const LOCKET = [
  '.kk......kk.', '.kgk....kgk.', '..kgk..kgk..', '..kkkggkkk..', '.krrrkkrrrk.', 'krwwrrrrrrrk',
  'krwrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..krrrrrrk..', '...krrrrk...', '....kkkk....',
];
const POTION = [
  '....kkkk....', '....kcck....', '...kkkkkk...', '....kbbk....', '....kbbk....', '...kbbbbk...',
  '..kwrrrrrk..', '.kwwrrrrggk.', '.kwrrrrrggk.', '.krrrrrgggk.', '..kggggggk..', '...kkkkkk...',
];
// w: light edge, g: main color, r: trim
const ICONS: Record<string, [string[], Record<string, string>]> = {
  'training-sword': [SWORD, { w: '#d9a877', g: '#a8703f' }],
  'iron-sword': [SWORD, { w: '#cfd6d8', g: '#8d9aa3' }],
  'steel-sword': [SWORD, { w: '#ffffff', g: '#8fd0e8' }],
  'wooden-shield': [SHIELD, { w: '#d9a877', g: '#a8703f' }],
  'iron-shield': [SHIELD, { w: '#cfd6d8', g: '#8d9aa3' }],
  'leather-cap': [HELM, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-helm': [HELM, { w: '#cfd6d8', g: '#8d9aa3' }],
  'leather-gloves': [GLOVES, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-gauntlets': [GLOVES, { w: '#cfd6d8', g: '#8d9aa3' }],
  'leather-boots': [BOOTS, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-boots': [BOOTS, { w: '#cfd6d8', g: '#8d9aa3' }],
  'power-ring': [RING, { w: '#f8e26a', g: '#c79a35', r: '#d8483c' }],
  'guard-amulet': [AMULET, { w: '#cfd6d8', g: '#8d9aa3', r: '#4793cf' }],
  'health-charm': [AMULET, { w: '#f8e26a', g: '#c79a35', r: '#5fb868' }],
  'life-crystal': [CRYSTAL, { w: '#ffe3f4', g: '#f08cc8', r: '#b0509a' }],
  'swift-feather': [FEATHER, { w: '#ffffff', g: '#9fd4f0', r: '#4793cf' }],
  'master-sword': [SWORD, { w: '#ffffff', g: '#9cc8ff', y: '#5a4fd0', h: '#3f35a0' }], // a blue hilt
  'bone-sword': [SWORD, { w: '#fff6dc', g: '#cbb994' }],
  'golden-sword': [SWORD, { w: '#fff0a0', g: '#e0a830' }],
  'assassin-blade': [SWORD, { w: '#8fe0a8', g: '#2f6b58' }],
  'vampire-blade': [SWORD, { w: '#ff8d8d', g: '#a01f3a' }],
  'cursed-greatsword': [SWORD, { w: '#c890ff', g: '#55308a' }],
  'spiked-shield': [SHIELD, { w: '#e8b080', g: '#7a4a4a' }],
  'tower-shield': [SHIELD, { w: '#a8c0e0', g: '#46608c' }],
  'dragon-shield': [SHIELD, { w: '#f0b04a', g: '#2f7a5a' }],
  'wizard-hat': [HAT, { w: '#8f7ae0', g: '#5040a0', r: '#f0c84e' }],
  'leaf-crown': [CROWN, { w: '#a8e078', g: '#4f9a48', r: '#e2503f' }],
  'berserker-helm': [HELM, { w: '#f09070', g: '#a03a30' }],
  'knight-helm': [HELM, { w: '#ffffff', g: '#a8c4e0', r: '#46608c' }],
  'chain-armor': [ARMOR, { w: '#b8bcc8', g: '#6c7488', r: '#5a3b4f' }],
  'thorn-armor': [ARMOR, { w: '#9ac860', g: '#4a7a3a', r: '#7a4a2c' }],
  'shadow-garb': [ARMOR, { w: '#6a5a8c', g: '#33284a', r: '#b0509a' }],
  'royal-robe': [ARMOR, { w: '#f8e0a0', g: '#a03468', r: '#f0c84e' }],
  'dragon-armor': [ARMOR, { w: '#f0b04a', g: '#2f7a5a', r: '#d8483c' }],
  'thief-gloves': [GLOVES, { w: '#6a5a8c', g: '#33284a', r: '#b0509a' }],
  'healer-gloves': [GLOVES, { w: '#ffffff', g: '#d8e0e0', r: '#d8483c' }],
  'giant-gauntlets': [GLOVES, { w: '#f0a860', g: '#a85a2c', r: '#5a3b4f' }],
  'running-boots': [BOOTS, { w: '#ffe08a', g: '#d8703c', r: '#ffffff' }],
  'moss-boots': [BOOTS, { w: '#a8e078', g: '#4f7a48', r: '#7a4a2c' }],
  'knight-boots': [BOOTS, { w: '#ffffff', g: '#a8c4e0', r: '#46608c' }],
  'thorn-ring': [RING, { w: '#9ac860', g: '#4a7a3a', r: '#e2503f' }],
  'troll-ring': [RING, { w: '#c98a58', g: '#8f5633', r: '#5fb868' }],
  'glass-ring': [RING, { w: '#ffffff', g: '#a8dce8', r: '#e0f8ff' }],
  'scholar-amulet': [AMULET, { w: '#f8e26a', g: '#c79a35', r: '#8f5ad0' }],
  'vampire-fang': [FANG, { w: '#ffffff', g: '#d8cdb8', r: '#a01f3a' }],
  'lucky-coin': [COIN, { w: '#fff0a0', g: '#e8b83c', r: '#a87428' }],
  'heart-locket': [LOCKET, { w: '#ffd0d8', g: '#f0c84e', r: '#e04868' }],
  'phoenix-feather': [FEATHER, { w: '#ffe08a', g: '#f08030', r: '#c8302c' }],
  'healing-potion': [POTION, { w: '#ffb0b8', g: '#a01f3a', r: '#e2405a', b: '#cfe4ea', c: '#a8703f' }], // b: glass, c: cork
  'courtyard-crystal': [CRYSTAL, { w: '#fff6c8', g: '#f0c84e', r: '#b0702a' }],
  'leather-armor': [ARMOR, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-armor': [ARMOR, { w: '#cfd6d8', g: '#8d9aa3' }],
};
export function itemIcon(key: string) {
  const [rows, colors] = ICONS[key] ?? [SHIELD, { w: '#ff00ff', g: '#ff00ff' }]; // loud, so missing art is noticed
  return sprite(rows, { ...PAL, ...colors });
}
export const itemColors = (key?: string) => (key ? ICONS[key]?.[1] : undefined);

// Metal gear is drawn as plates, everything else as leather or cloth. New items need no art here beyond their colors.
const metal = (key?: string) => !!key && /^(iron|steel|golden|vampire|assassin|cursed|tower|dragon|spiked|berserker|knight|chain|giant)-/.test(key);
type HeroFace = 'down' | 'up' | 'right' | 'left';
export const HERO = { w: 32, h: 40, x: 16, y: 26 }; // x, y: the point that stands on the fighter's position

// One picture of the hero, drawn from the feet up, one layer for each thing they wear.
// Their side's color stays on the collar, belt and helmet crest, so two players in the same armor can still be told apart.
function hero(face: HeroFace, frame: number, gear: Gear, side = 0) {
  const { R, M, finish } = pen(HERO.w, HERO.h - 2, 2), team = TEAM[side], hair = HAIR[side];
  const step = [0, 1, 0, -1][frame], up = step ? 1 : 0; // the body rises a little with each step
  const c = { head: itemColors(gear.head), chest: itemColors(gear.chest), hands: itemColors(gear.hands), feet: itemColors(gear.feet) };
  const worn = [gear.accessory1, gear.accessory2].filter(k => k !== undefined);
  const jewel = itemColors(worn.find(k => [AMULET, CRYSTAL, FANG, COIN, LOCKET].includes(ICONS[k]?.[0]))), ring = itemColors(worn.find(k => ICONS[k]?.[0] === RING));
  const cloth = '#54456e', back = face === 'up', sideways = face === 'left' || face === 'right';

  const leg = (x: number, lift: number, dark: boolean) => {
    const t = (color: string) => (dark ? shade(color, -0.3) : color), boot = c.feet?.g ?? '#6e4334', tall = c.feet ? 7 : 4;
    R(t(cloth), x, 27, 5, 9 - lift); R(t(shade(cloth, -0.25)), x + 4, 27, 1, 9 - lift);
    R(t(boot), x, 37 - tall - lift, 5, tall); R(t(shade(boot, -0.35)), x, 36 - lift, 5, 1);
    if (sideways) R(t(boot), x + 5, 34 - lift, 2, 3);
    if (c.feet) { R(t(c.feet.w), x, 30 - lift, 5, 2); if (metal(gear.feet)) { R(t(c.feet.w), x + 1, 32 - lift, 1, 4); R(t(shade(boot, -0.35)), x, 33 - lift, 5, 1); } }
  };
  const arm = (x: number, dy: number, dark = false) => {
    const t = (color: string) => (dark ? shade(color, -0.3) : color), y = 19 - up + dy, sleeve = c.chest && metal(gear.chest) ? '#6b6478' : team;
    R(t(sleeve), x, y, 4, 5); R(t(shade(sleeve, -0.25)), x, y + 4, 4, 1);
    if (c.hands) { R(t(c.hands.g), x, y + 4, 4, 5); R(t(c.hands.w), x, y + 4, 4, metal(gear.hands) ? 2 : 1); if (metal(gear.hands)) R(t(shade(c.hands.g, -0.4)), x, y + 7, 4, 1); }
    else R(t(SKIN), x, y + 5, 4, 3);
    if (ring && !dark) R(ring.r ?? ring.g, x + 1, y + 7, 2, 1);
  };
  const y = 18 - up;
  // A pointed hat or a crown, instead of a cap or helmet. x and wide: where its brim goes. False if they wear neither.
  const hat = ({ w, g, r = g }: Record<string, string>, h: number, x: number, wide: number) => {
    const shape = ICONS[gear.head!][0], d = shade(g, -0.35);
    if (shape === CROWN) {
      R(g, x + 2, h + 3, wide - 4, 3); R(w, x + 2, h + 3, wide - 4, 1); R(d, x + 2, h + 5, wide - 4, 1);
      for (const i of [2, 7, 12, wide - 5]) { R(g, x + i, h, 3, 3); R(w, x + i, h, 1, 2); R(r, x + i + 1, h + 4, 1, 1); }
      return true;
    }
    if (shape !== HAT) return false;
    [3, 5, 8, 10, 12, 14, 15].forEach((n, i) => { const at = x + Math.round((wide - n) / 2) + (i < 2 ? 2 : 0); R(g, at, h - 4 + i, n); R(w, at, h - 4 + i, 1 + (i >> 2)); R(d, at + n - 1 - (i >> 1), h - 4 + i, 1 + (i >> 1)); });
    R(r, x + 3, h + 3, wide - 6, 2); R(g, x, h + 5, wide, 2); R(w, x, h + 5, wide, 1); R(d, x, h + 6, wide, 1);
    return true;
  };

  if (sideways) {
    if (step) { leg(step > 0 ? 9 : 16, 1, true); leg(step > 0 ? 16 : 9, 0, false); } else { leg(14, 0, true); leg(12, 0, false); }
    arm(17 - step * 2, 0, true);
    // Body
    R(team, 11, y, 10, 11); R(shade(team, -0.28), 11, y, 3, 11);
    if (c.chest) {
      R(c.chest.g, 11, y + 1, 10, 7); R(shade(c.chest.g, -0.3), 11, y + 1, 3, 7); R(c.chest.w, 18, y + 1, 2, 5);
      if (metal(gear.chest)) { R(c.chest.g, 20, y + 2, 2, 4); R(shade(c.chest.g, -0.2), 11, y + 9, 10, 3); }
    }
    R(shade(team, -0.1), 11, y + 8, 10, 1); R('#f3e3c3', 18, y + 8, 2, 1);
    arm(14 + step * 2, 0);
    if (c.chest) { const m = metal(gear.chest); R(c.chest.g, 13 + step, y, 6, m ? 5 : 3); R(c.chest.w, 13 + step, y, 6, m ? 2 : 1); if (m) R(shade(c.chest.g, -0.35), 13 + step, y + 4, 6, 1); }
    // Head
    const h = 3 - up;
    R(hair, 10, h, 12, 1); R(hair, 8, h + 1, 15, 2); R(hair, 7, h + 3, 17, 10); R(hair, 8, h + 13, 9, 2);
    R(SKIN, 15, h + 6, 9, 9); R(SKIN, 24, h + 10, 1, 2); R(shade(SKIN, -0.15), 15, h + 14, 8, 1); R(hair, 14, h + 5, 10, 2); R(hair, 14, h + 7, 3, 2);
    R(shade(hair, 0.25), 11, h + 2, 7, 1); R(shade(hair, 0.25), 9, h + 4, 3, 1); R(shade(hair, -0.3), 7, h + 10, 6, 3); R(shade(hair, -0.3), 8, h + 13, 8, 2);
    R(SKIN, 13, h + 9, 2, 3); R(K, 20, h + 8, 2, 4); R('#ffffff', 20, h + 8, 1, 1); R('#e8937c', 18, h + 12, 2, 1);
    if (c.head && !hat(c.head, h, 6, 21)) {
      const { w, g } = c.head, d = shade(g, -0.35);
      R(g, 10, h - 1, 12, 2); R(g, 8, h + 1, 15, 2); R(g, 7, h + 3, 18, 4); R(w, 12, h, 8, 1); R(w, 10, h + 2, 5, 2);
      if (metal(gear.head)) {
        R(g, 7, h + 7, 11, 8); R(d, 7, h + 12, 10, 3); R(w, 15, h + 7, 2, 7); R(w, 7, h + 6, 18, 1); R(g, 23, h + 7, 2, 4);
        R(team, 8, h - 3, 12, 3); R(shade(team, 0.3), 10, h - 3, 9, 1); R(team, 5, h - 1, 4, 5); R(shade(team, -0.3), 5, h + 2, 2, 3);
      } else { R(d, 7, h + 6, 19, 1); R(g, 10, h + 7, 4, 7); R(w, 10, h + 7, 1, 6); }
    }
    return finish(face === 'left');
  }

  leg(10, step > 0 ? 2 : 0, false); leg(17, step < 0 ? 2 : 0, false);
  arm(5, step); arm(23, -step);
  // Body
  R(team, 9, y, 14, 11); R(shade(team, -0.28), 19, y + 1, 4, 10); R(shade(team, 0.2), 10, y + 2, 2, 5); R(shade(team, -0.4), 9, y + 10, 14, 1);
  if (c.chest) {
    const { w, g } = c.chest, d = shade(g, -0.35);
    if (metal(gear.chest)) {
      R(g, 9, y + 1, 14, 7); R(d, 20, y + 1, 3, 7); R(w, 10, y + 2, 4, 3); R(back ? d : w, 15, y + 1, 2, 7); R(d, 17, y + 3, 1, 5); R(d, 10, y + 6, 12, 1);
      M(g, 9, y + 9, 6, 3); M(d, 9, y + 11, 6, 1); M(w, 9, y + 9, 6, 1);
      M(g, 4, y, 6, 5); M(w, 5, y, 4, 2); M(d, 4, y + 4, 6, 1); // shoulder plates
    } else {
      R(g, 9, y + 1, 14, 9); R(d, 20, y + 1, 3, 9); M(w, 9, y + 1, 2, 9); M(g, 6, y, 4, 3); M(w, 6, y, 4, 1);
      if (!back) { R(team, 14, y + 1, 4, 7); for (const j of [2, 4, 6]) R('#f3e3c3', 14, y + j, 4, 1); } // laces
      else R(d, 15, y + 1, 2, 9);
    }
  }
  R(shade(team, -0.1), 9, y + 8, 14, 1); R(shade(team, -0.45), 9, y + 9, 14, 1); if (!back) R('#f8e26a', 14, y + 8, 4, 2);
  if (!back) R(c.chest ? team : '#f3e3c3', 12, y, 8, 1);
  if (jewel && !back) { M(jewel.w, 12, y + 1, 1, 2); M(jewel.w, 13, y + 3, 1, 1); R(jewel.g, 14, y + 3, 4, 4); R(jewel.r ?? jewel.w, 15, y + 4, 2, 2); }
  // Head
  const h = 3 - up;
  R(hair, 11, h, 10, 1); R(hair, 9, h + 1, 14, 2); R(hair, 7, h + 3, 18, 10); R(hair, 8, h + 13, 16, 2);
  R(shade(hair, 0.25), 11, h + 2, 7, 1); R(shade(hair, 0.25), 9, h + 4, 4, 1);
  if (back) { R(shade(hair, -0.3), 7, h + 10, 18, 3); R(shade(hair, -0.3), 9, h + 13, 14, 2); for (const x of [10, 15, 20]) R(shade(hair, -0.3), x, h + 7, 1, 4); }
  else {
    R(SKIN, 9, h + 7, 14, 7); R(SKIN, 10, h + 14, 12, 1); R(shade(SKIN, -0.15), 11, h + 14, 10, 1); M(shade(hair, -0.3), 7, h + 9, 2, 4);
    R(hair, 9, h + 6, 14, 1); R(hair, 9, h + 7, 4, 1); R(hair, 15, h + 7, 5, 1); R(hair, 9, h + 8, 2, 1);
    M(K, 11, h + 8, 2, 4); M('#ffffff', 11, h + 8, 1, 1); M('#e8937c', 9, h + 12, 2, 1); R('#b8695a', 15, h + 13, 2, 1);
  }
  if (c.head && !hat(c.head, h, 5, 22)) {
    const { w, g } = c.head, d = shade(g, -0.35);
    R(g, 11, h - 1, 10, 2); R(g, 9, h + 1, 14, 2); R(g, 7, h + 3, 18, 4); R(d, 22, h + 3, 3, 4); R(w, 12, h, 6, 1); R(w, 10, h + 2, 4, 2);
    if (metal(gear.head)) {
      if (back) { R(g, 7, h + 6, 18, 9); R(d, 21, h + 5, 4, 10); R(d, 7, h + 12, 18, 1); R(w, 9, h + 6, 2, 5); }
      else { M(g, 7, h + 6, 3, 9); M(g, 9, h + 12, 3, 3); R(w, 7, h + 6, 18, 1); R(w, 15, h + 6, 2, 6); M(d, 9, h + 7, 1, 5); }
      R(team, 14, h - 3, 4, 7); R(shade(team, 0.3), 14, h - 3, 1, 6); R(shade(team, -0.3), 17, h - 2, 1, 6); // crest
      if (back) R(team, 14, h + 4, 4, 7);
    } else {
      R(d, 15, h, 2, 6); R(d, 7, h + 6, 18, 1);
      if (back) { R(g, 7, h + 7, 18, 5); R(d, 7, h + 11, 18, 1); } else { M(g, 6, h + 7, 3, 6); M(w, 6, h + 7, 1, 5); }
    }
  }
  return finish();
}

// Every walking picture of a fighter. Names look like left-2: facing, frame.
export const heroFrames = (side: number, gear: Gear) => (['down', 'up', 'right', 'left'] as const).flatMap(face =>
  [0, 1, 2, 3].map((frame): [string, HTMLCanvasElement] => [`${face}-${frame}`, hero(face, frame, gear, side)]));

// A sword pointing right, held by the grip at its left end. It glows in the color of its rarity, unless it is common.
const GLOW = 3; // room for that on every side
export const BLADE = { w: 36 + 2 * GLOW, h: 11 + 2 * GLOW, x: 4 + GLOW, y: 5 + GLOW };
export function blade(key = 'training-sword', rarity: Rarity = 'common') {
  const { R, finish } = pen(BLADE.w - 2 * GLOW, BLADE.h - 2 * GLOW), { w, g, y, h = '#7a3f2c' } = itemColors(key) ?? { w: '#ffffff', g: '#ffffff' } as Record<string, string>, wide = key === 'master-sword' || key === 'steel-sword' || key === 'cursed-greatsword' ? 1 : 0;
  R('#f0c84e', 1, 4, 2, 3); R(h, 3, 4, 5, 3); R(shade(h, 0.25), 3, 4, 5, 1); // pommel and grip
  R(y ?? (metal(key) ? '#f0c84e' : shade(g, -0.3)), 8, 1, 2, 9); R(shade(y ?? g, -0.35), 8, 8, 2, 2);
  R(g, 10, 3 - wide, 21, 5 + 2 * wide); R(w, 10, 3 - wide, 21, 2 + wide); R(shade(g, -0.3), 10, 7 + wide, 21, 1); R(g, 31, 4 - wide, 2, 3 + 2 * wide); R(w, 31, 4, 3, 2);
  if (metal(key)) R(shade(g, -0.2), 11, 5, 15, 1);
  const sword = finish(), { c, x } = canvas(BLADE.w, BLADE.h);
  if (rarity !== 'common') {
    const light = canvas(sword.width, sword.height); // the sword's shape in one color
    light.x.drawImage(sword, 0, 0); light.x.globalCompositeOperation = 'source-in';
    light.x.fillStyle = RARITY_COLORS[rarity]; light.x.fillRect(0, 0, sword.width, sword.height);
    for (const [far, alpha] of [[3, 0.12], [2, 0.25], [1, 1]]) { // soft outside, solid next to the sword
      x.globalAlpha = alpha;
      for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) x.drawImage(light.c, GLOW + i * far, GLOW + j * far);
    }
    x.globalAlpha = 1;
  }
  x.drawImage(sword, GLOW, GLOW);
  return c;
}

// A shield as seen from the front, the side or behind. It lights up while raised and turns grey when the guard is broken.
export function shield(key: string | undefined, side: number, view: 'front' | 'side' | 'back', state: 'low' | 'up' | 'broken') {
  const base = itemColors(key) ?? { w: '#e7f2ee', g: '#9fc4bd' }, tone = (color: string) => (state === 'broken' ? '#6d5a6c' : state === 'up' ? shade(color, 0.22) : color);
  const g = tone(base.g), w = state === 'up' ? '#fff8e6' : tone(base.w), d = shade(g, -0.35), team = state === 'broken' ? '#8b6f86' : TEAM[side];
  if (view === 'side') {
    const { R, finish } = pen(9, 24);
    R(g, 2, 3, 5, 17); R(g, 3, 1, 3, 21); R(w, 5, 3, 2, 17); R(w, 4, 1, 2, 2); R(team, 5, 8, 3, 6); R(d, 2, 3, 1, 17);
    return finish();
  }
  const { R, M, finish } = pen(20, 24);
  const rows = [16, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 18, 16, 16, 14, 14, 12, 10, 8, 6, 4];
  rows.forEach((n, i) => { R(w, 10 - n / 2, 1 + i, n); if (i > 1 && n > 4) R(g, 12 - n / 2, 1 + i, n - 4); });
  R(d, 15, 3, 1, 12);
  if (view === 'back') { R(d, 5, 7, 10, 2); R('#7a3f2c', 8, 5, 4, 8); return finish(); }
  if (!metal(key)) { R(d, 6, 3, 1, 13); R(d, 13, 3, 1, 13); } else M(w, 3, 5, 1, 1);
  R(team, 8, 5, 4, 11); R(team, 5, 8, 10, 4); R(shade(team, 0.3), 8, 5, 1, 11); R(shade(team, -0.25), 5, 11, 10, 1); // emblem
  return finish();
}

// The hero standing on the arena floor, wearing their gear.
// Taller than needed: the page fits the width and trims the floor above and below.
export function portrait(gear: Gear, weapon?: Rarity) {
  const { c, x } = canvas(80, 220);
  x.drawImage(room(), 5 * TILE, 2 * TILE, 80, 220, 0, 0, 80, 220);
  x.fillStyle = '#1b0e204d'; x.fillRect(27, 124, 26, 8);
  if (gear.weapon) { x.save(); x.translate(55, 119); x.rotate(-Math.PI / 2); x.drawImage(blade(gear.weapon, weapon), -BLADE.x - 2, -BLADE.y); x.restore(); }
  x.drawImage(hero('down', 0, gear), 24, 90);
  if (gear.shield) x.drawImage(shield(gear.shield, 0, 'front', 'low'), 15, 106);
  return c;
}
