// Original placeholder sprites, written as text so they are easy to edit.
import { MAP, T } from '../shared/rules.js';

const PAL: Record<string, string> = { k: '#1d1024', h: '#7a3f2c', s: '#f2bd90', r: '#d8483c', d: '#992f3b', b: '#5a3b4f', y: '#f3e3c3' };
const BLUE = { ...PAL, h: '#d9b25c', r: '#4793cf', d: '#2f639c' };
const LEGS = ['..kbbkkbbk..', '..kkk..kkk..'], STEP = ['..kbbkkkkk..', '..kkk.......'];
const HEAD = ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.'];
const BODY = {
  down: [...HEAD, '.khhsssshhk.', '.khsksskshk.', '.khsksskshk.', '..kssssssk..', '..kyyyyyyk..', '.krrrrrrrrk.', 'ksrrrrrrrrsk', 'ksrrddddrrsk', '.kkrrrrrrkk.'],
  up: [...HEAD, '.khhhhhhhhk.', '.khhhhhhhhk.', '.khhhhhhhhk.', '..khhhhhhk..', '..kyyyyyyk..', '.krrryyrrrk.', 'ksrrryyrrrsk', 'ksrrddddrrsk', '.kkrrrrrrkk.'],
  right: [...HEAD, '.khhhhssssk.', '.khhhsskssk.', '.khhhsskssk.', '..khssssssk.', '..kyyyyyyk..', '..krrrrrrk..', '..krrsrrrk..', '..krrssrrk..', '..kkrrrrkk..'],
};
const flip = (rows: string[]) => rows.map(r => [...r].reverse().join(''));

function canvas(w: number, h: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return { c, x: c.getContext('2d')! };
}
function sprite(rows: string[], pal: Record<string, string>) {
  const { c, x } = canvas(rows[0].length, rows.length);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); } }));
  return c;
}
export function heroes() { // keys look like hero0-left-2: slot, facing, frame
  const out: [string, HTMLCanvasElement][] = [];
  [PAL, BLUE].forEach((pal, slot) => {
    for (const face of ['down', 'up', 'right', 'left'] as const) {
      const body = face === 'left' ? flip(BODY.right) : BODY[face];
      [LEGS, STEP, LEGS, flip(STEP)].forEach((legs, f) => out.push([`hero${slot}-${face}-${f}`, sprite([...body, ...legs], pal)]));
    }
  });
  return out;
}
export function room() {
  const { c, x } = canvas(MAP[0].length * T, MAP.length * T);
  const R = (col: string, a: number, b: number, w: number, h: number) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  MAP.forEach((row, j) => [...row].forEach((ch, i) => {
    const a = i * T, b = j * T, v = (i * 7 + j * 13 + i * j * 3) % 11;
    if (ch === '.') {
      R('#4c7f7b', a, b, T, T); R('#437370', a, b + 15, T, 1); R('#437370', a + 15, b, 1, T);
      if (v < 3) { R('#5b9089', a + 4, b + 5, 3, 1); R('#437370', a + 9, b + 10, 4, 1); }
      if (MAP[j - 1]?.[i] === '#') R('#33595b', a, b, T, 4);
      if (row[i - 1] === '#') R('#3b6664', a, b, 3, T);
    } else {
      R('#7d4a63', a, b, T, T); R('#96607a', a, b, T, 2); R('#5a3049', a, b + 7, T, 1); R('#5a3049', a, b + 15, T, 1);
      R('#5a3049', a + (j % 2 ? 4 : 11), b + 2, 1, 5); R('#5a3049', a + (j % 2 ? 11 : 4), b + 8, 1, 7);
      if (j > 0 && j < MAP.length - 1 && i > 0 && i < row.length - 1) { R('#b07a90', a, b, T, 3); R('#40203a', a, b + 13, T, 3); }
    }
  }));
  return c;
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
// w: light edge, g: main color, r: trim
const ICONS: Record<string, [string[], Record<string, string>]> = {
  'training-sword': [SWORD, { w: '#d9a877', g: '#a8703f' }],
  'iron-sword': [SWORD, { w: '#cfd6d8', g: '#8d9aa3' }],
  'steel-sword': [SWORD, { w: '#ffffff', g: '#8fd0e8' }],
  'wooden-shield': [SHIELD, { w: '#d9a877', g: '#a8703f' }],
  'iron-shield': [SHIELD, { w: '#cfd6d8', g: '#8d9aa3' }],
  'leather-armor': [ARMOR, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-armor': [ARMOR, { w: '#cfd6d8', g: '#8d9aa3' }],
};
export function itemIcon(key: string) {
  const [rows, colors] = ICONS[key] ?? [SHIELD, { w: '#ff00ff', g: '#ff00ff' }]; // loud, so missing art is noticed
  return sprite(rows, { ...PAL, ...colors });
}
export function portrait() { // the hero standing on the arena floor
  const { c, x } = canvas(48, 32), hero = sprite([...BODY.down, ...LEGS], PAL);
  x.drawImage(room(), 5 * T, 4 * T, 48, 32, 0, 0, 48, 32);
  x.fillStyle = '#1b0e204d'; x.fillRect(18, 21, 12, 4);
  x.drawImage(hero, 18, 9);
  return c;
}
