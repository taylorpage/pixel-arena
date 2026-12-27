// Original placeholder sprites, written as text so they are easy to edit.
import type { Gear } from '../shared/items.js';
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
export function room(map = MAP) {
  const { c, x } = canvas(map[0].length * T, map.length * T);
  const near = [-1, 0, 1], floor = (i: number, j: number) => map[j]?.[i] === '.';
  const R = (col: string, a: number, b: number, w: number, h: number) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  map.forEach((row, j) => [...row].forEach((ch, i) => {
    const a = i * T, b = j * T, v = (i * 7 + j * 13 + i * j * 3) % 11;
    if (ch === '.') {
      R('#4c7f7b', a, b, T, T); R('#437370', a, b + 15, T, 1); R('#437370', a + 15, b, 1, T);
      if (v < 3) { R('#5b9089', a + 4, b + 5, 3, 1); R('#437370', a + 9, b + 10, 4, 1); }
      if (map[j - 1]?.[i] === '#') R('#33595b', a, b, T, 4);
      if (row[i - 1] === '#') R('#3b6664', a, b, 3, T);
    } else if (!near.some(dy => near.some(dx => floor(i + dx, j + dy)))) {
      R('#1b0e20', a, b, T, T); // solid rock, away from any floor
    } else {
      R('#7d4a63', a, b, T, T); R('#96607a', a, b, T, 2); R('#5a3049', a, b + 7, T, 1); R('#5a3049', a, b + 15, T, 1);
      R('#5a3049', a + (j % 2 ? 4 : 11), b + 2, 1, 5); R('#5a3049', a + (j % 2 ? 11 : 4), b + 8, 1, 7);
      if (floor(i, j - 1) && floor(i, j + 1) && floor(i - 1, j) && floor(i + 1, j)) // a pillar
        { R('#b07a90', a, b, T, 3); R('#40203a', a, b + 13, T, 3); }
    }
  }));
  return c;
}

// Stairs down, two tiles wide, which mark the way out of a dungeon.
export function stairs() {
  const { c, x } = canvas(2 * T, 2 * T);
  x.fillStyle = '#1d1024'; x.fillRect(4, 4, 24, 24);
  ['#f3e3c3', '#cdb3c4', '#8b6f86', '#5a3b4f'].forEach((color, i) => { x.fillStyle = color; x.fillRect(6, 6 + i * 5, 20, 4); });
  return c;
}

const BEETLE = [
  '....kkkkkkkk....', '...kqqppppppk...', '..kqqpppnppppk..', '.kkqppppnppppkk.', 'k.kpppppnppppk.k', '.kkpppppnppppkk.',
  'k.kkppppnpppkk.k', '..knnnnnnnnnnk..', '.kkneennnneenkk.', 'k..knnnnnnnnk..k', '....kkkkkkkk....',
];
// Three pictures: from the front, from behind (no eyes), and white for the moment it is hit.
const CHEST = [
  '.kkkkkkkkkkkk.', 'kwwwwwwwwwwwwk', 'kggggggggggggk', 'kggggggggggggk', 'kkkkkyyyykkkkk',
  'kgggkykkykgggk', 'kggggyyyyggggk', 'kggggggggggggk', 'kddddddddddddk', '.kkkkkkkkkkkk.',
];
const OPENED = [
  '.kkkkkkkkkkkk.', 'kggggggggggggk', 'kddddddddddddk', 'kkkkkkkkkkkkkk', 'knnnnnnnnnnnnk',
  'knnnnnnnnnnnnk', 'kkkkkkkkkkkkkk', 'kggggggggggggk', 'kddddddddddddk', '.kkkkkkkkkkkk.',
];
export const chest = (opened: boolean) =>
  sprite(opened ? OPENED : CHEST, { k: '#1d1024', w: '#e0a868', g: '#b5723c', d: '#7a4428', y: '#f8e26a', n: '#38203a' });

export function beetleFrames(): [string, HTMLCanvasElement][] {
  const pal = { k: '#1d1024', p: '#6a4aa3', q: '#a57ae0', n: '#412c6b', e: '#f8e26a' };
  return [
    ['front', sprite(BEETLE, pal)], ['back', sprite(BEETLE, { ...pal, e: pal.n })],
    ['white', sprite(BEETLE, Object.fromEntries(Object.keys(pal).map(k => [k, '#ffffff'])))],
  ];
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
  'leather-armor': [ARMOR, { w: '#c98a58', g: '#8f5633', r: '#5a3b4f' }],
  'iron-armor': [ARMOR, { w: '#cfd6d8', g: '#8d9aa3' }],
};
export function itemIcon(key: string) {
  const [rows, colors] = ICONS[key] ?? [SHIELD, { w: '#ff00ff', g: '#ff00ff' }]; // loud, so missing art is noticed
  return sprite(rows, { ...PAL, ...colors });
}
export const itemColors = (key?: string) => (key ? ICONS[key]?.[1] : undefined);

type HeroFace = keyof typeof BODY;
// One picture of the hero in their armor. With a side, that side's color stays on the collar and belt
// over a chest piece, so two players in the same armor can still be told apart.
function hero(face: HeroFace, legs: string[], gear: Gear, side?: number) {
  const head = itemColors(gear.head), chest = itemColors(gear.chest), hands = itemColors(gear.hands), feet = itemColors(gear.feet);
  const helmet = face === 'down' ? 4 : 7; // from the back and side it covers all the hair
  // Give each covered part its own letters, so it can take the colors of the item worn there.
  const rows = [...BODY[face], ...legs].map((row, j) =>
    j < helmet && head ? row.replace(/h/g, j === 0 || j >= 3 ? 'G' : 'W')
    : (j === 9 || j === 10) && hands ? row.replace(/s/g, 'N')
    : j >= BODY[face].length && feet ? row.replace(/b/g, 'F') : row);
  const pal: Record<string, string> = { ...(side ? BLUE : PAL) }, color = pal.r;
  if (head) { pal.W = head.w; pal.G = head.g; }
  if (hands) pal.N = hands.w; // the light shade, or gloves vanish against a matching chest piece
  if (feet) pal.F = feet.g;
  if (chest) { pal.r = chest.g; pal.d = chest.w; }
  if (chest && side !== undefined) pal.y = pal.d = color;
  return { rows, pal };
}

// Every walking picture of an arena fighter. Names look like left-2: facing, frame.
export function heroFrames(side: number, gear: Gear) {
  return (['down', 'up', 'right', 'left'] as const).flatMap(face =>
    [LEGS, STEP, LEGS, flip(STEP)].map((legs, f): [string, HTMLCanvasElement] => {
      const left = face === 'left', { rows, pal } = hero(left ? 'right' : face, left ? flip(legs) : legs, gear, side);
      return [`${face}-${f}`, sprite(left ? flip(rows) : rows, pal)];
    }));
}

// The hero standing on the arena floor, wearing their gear.
// Taller than needed: the page fits the width and trims the floor above and below.
export function portrait(gear: Gear) {
  const { c, x } = canvas(40, 110);
  x.drawImage(room(), 5 * T, 2 * T, 40, 110, 0, 0, 40, 110);
  x.fillStyle = '#1b0e204d'; x.fillRect(14, 60, 12, 4);
  const { rows, pal } = hero('down', LEGS, gear);
  x.drawImage(sprite(rows, pal), 14, 48);
  if (gear.weapon) x.drawImage(itemIcon(gear.weapon), 25, 47);
  if (gear.shield) x.drawImage(itemIcon(gear.shield), 4, 52);
  return c;
}
