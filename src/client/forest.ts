// The forest: how dungeons look. Drawn from the map alone, so the same dungeon always looks the same.
import { T, solid } from '../shared/rules.js';
import { DETAIL, canvas, pen, shade } from './art.js';

const TILE = T * DETAIL;
type Picture = HTMLCanvasElement;
type Pen = ReturnType<typeof pen>['R'];

const hash = (x: number, y: number, n = 0) => { // from 0 up to 1, always the same for the same place
  let h = Math.imul(x + 71, 374761393) ^ Math.imul(y + 13, 668265263) ^ Math.imul(n + 5, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Smooth random hills from 0 to 1, each about size pixels wide. wrap: how many of them until it repeats.
function hills(x: number, y: number, size: number, n: number, wrap = 1e6) {
  const i = Math.floor(x / size), j = Math.floor(y / size), u = x / size - i, v = y / size - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), at = (p: number, q: number) => hash((i + p) % wrap, (j + q) % wrap, n);
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

function blob(R: Pen, color: string, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.ceil(cy - ry); y < cy + ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - cy) / ry) ** 2)));
    if (w) R(color, Math.round(cx) - w, y, 2 * w);
  }
}
// A leafy ball: dark below, light at the top left, with loose leaves over it.
function leaves(R: Pen, g: string, cx: number, cy: number, rx: number, ry: number, n: number) {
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
const GREENS = ['#4c8a4a', '#3f7d55', '#6a9445', '#377066'];
export const TREE = { w: 52, h: 58 };
// far: how deep in the forest it stands, from 0. Deeper trees are darker, so the clearings stand out.
function tree(kind: number, far: number) {
  const { R, finish } = pen(TREE.w, TREE.h), g = dusk(GREENS[kind % GREENS.length], far), bark = dusk('#7a5038', far);
  R(bark, 22, 38, 8, 17); R(shade(bark, 0.2), 23, 38, 2, 15); R(shade(bark, -0.35), 28, 38, 2, 17);
  R(bark, 19, 53, 14, 2); R(shade(bark, -0.35), 27, 54, 7, 1); // roots
  if (kind === 3) { // a pine
    for (const [top, w, h] of [[24, 40, 22], [13, 32, 19], [2, 22, 17]]) for (let j = 0; j < h; j++) {
      const n = Math.max(2, Math.round((w * (j + 1)) / h / 2) * 2), x = 26 - n / 2, y = top + j, ragged = j === h - 1;
      R(j > h - 5 ? shade(g, -0.35) : g, x, y, n); R(shade(g, 0.22), x + 1, y, Math.max(1, n >> 2)); R(shade(g, -0.25), x + n - (n >> 2), y, n >> 2);
      if (ragged) for (let k = x + 1; k < x + n - 2; k += 5) R(shade(g, -0.35), k, y + 1, 3);
    }
  } else {
    for (const [x, y, rx, ry] of [[26, 33, 17, 12], [13, 28, 11, 11], [39, 28, 11, 11], [26, 16, 16, 14], [25, 26, 14, 10]]) leaves(R, g, x, y, rx, ry, kind * 9 + x);
    if (kind === 2) for (let k = 0; k < 9; k++) R(dusk('#e2803f', far), 9 + Math.floor(hash(k, 3) * 34), 10 + Math.floor(hash(k, 4) * 26), 2, 2); // fruit
  }
  return finish();
}

// What grows along the edges, in several sizes so that no two stretches look alike.
function bush(kind: number, size: number) {
  const w = 14 + size * 8, h = 13 + size * 5, { R, finish } = pen(w, h), g = shade(GREENS[kind], -0.08), cx = w / 2, cy = h / 2;
  if (size) { leaves(R, g, cx - w * 0.23, cy + h * 0.1, w * 0.25, h * 0.36, kind); leaves(R, g, cx + w * 0.23, cy + h * 0.12, w * 0.25, h * 0.34, kind + 5); }
  leaves(R, g, cx, cy, size ? w * 0.33 : w * 0.45, h * 0.44, kind + 9);
  for (let k = 0; k < size * 3; k++) {
    const x = Math.round(w * (0.2 + 0.55 * hash(k, kind, 7))), y = Math.round(h * (0.25 + 0.45 * hash(k, kind, 8)));
    if (kind === 1) { R('#d8483c', x, y, 2, 2); R('#ffb0a0', x, y, 1, 1); }
    if (kind === 2) { R('#f6e9dc', x, y, 3, 1); R('#f6e9dc', x + 1, y - 1, 1, 3); R('#f8e26a', x + 1, y, 1, 1); }
  }
  return finish();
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

export const THING = { w: 36, h: 40, y: 22 }; // y: the row that stands on the middle of its tile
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
export function forest(map: readonly string[]) {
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
  const inside = reach((i, j) => map[j][i] !== '.' && map[j][i] !== 'o'), outside = reach(floor);

  const rgb = (color: string) => [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
  const GRASS = ['#3f7350', '#467c52', '#4e8654', '#5a9158'].map(rgb), DIRT = ['#7d6a4e', '#8a7656', '#96825f'].map(rgb), DEEP = rgb('#12241f');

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
      const wall = (px: number, py: number) => solid(map, (px + 0.5) / DETAIL, (py + 0.5) / DETAIL) && map[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] !== 'o';
      for (let q = 0; q < TILE; q++) for (let p = 0; p < TILE; p++) {
        const px = X + p, py = Y + q, speck = hash(px >> 1, py, 2);
        let color: number[], light = 1;
        const bent = Math.round((hills(px, py, 7, 7) - 0.5) * 7); // so the edge of the ground is not a straight line
        if (wall(px + bent, py + bent)) color = DEEP;
        else {
          const d = deep(px, py) + hills(px, py, 26, 3) * 0.9 + (hash(px, py, 9) - 0.5) * 0.12, bare = hills(px, py, 80, 4) * 0.7 + hills(px, py, 20, 10) * 0.3 - Math.max(0, d - 4.2) * 0.05;
          if (d > 3.1 && bare > 0.27) color = DIRT[speck > 0.93 ? 2 : speck < 0.06 || d < 3.16 ? 0 : 1];
          else color = GRASS[Math.max(0, Math.min(3, Math.floor(hills(px, py, 34, 5) * 2.4 + hills(px, py, 9, 6) * 0.9 + (speck > 0.92 ? 1 : 0))))];
          light = wall(px, py - 7) || wall(px - 4, py) ? 0.62 : wall(px, py - 13) || wall(px - 8, py) ? 0.8 : 1; // shade under the trees
        }
        const k = (q * TILE + p) * 4;
        picture.data[k] = color[0] * light; picture.data[k + 1] = color[1] * light; picture.data[k + 2] = Math.min(255, color[2] * (light + (1 - light) * 0.35)); picture.data[k + 3] = 255;
      }
      x.putImageData(picture, X - ox, Y - oy); // this ignores translate
      if (ch !== '.') return;
      // Grass in tufts, flowers in groups, and now and then something bigger.
      for (let k = 0; k < 4; k++) {
        const a = X + Math.floor(hash(i, j, k + 20) * 28), b = Y + 4 + Math.floor(hash(i, j, k + 30) * 24), kind = hash(i, j, k + 40);
        const dirt = deep(a, b) > 2.7;
        if (kind < (dirt ? 0.12 : 0.6)) for (const [dx, h] of [[0, 3], [2, 5], [4, 3]]) { x.fillStyle = dx === 2 ? '#86c060' : '#356848'; x.fillRect(a + dx, b - h, 1, h); }
        else if (!dirt && hills(X, Y, 120, 8) > 0.55 && kind < 0.85) { // flowers
          x.fillStyle = '#356848'; x.fillRect(a + 1, b, 1, 3);
          x.fillStyle = ['#f6e9dc', '#f8e26a', '#c9a8f2', '#ff9ab0'][Math.floor(hills(X, Y, 200, 12) * 4)]; x.fillRect(a, b - 1, 3, 1); x.fillRect(a + 1, b - 2, 1, 3);
          x.fillStyle = '#c79a35'; x.fillRect(a + 1, b - 1, 1, 1);
        }
      }
      if (hash(i, j, 50) < (inside[j][i] < 2 ? 0.3 : 0.07)) x.drawImage(litters[Math.floor(hash(i, j, 51) * litters.length)], X + Math.floor(hash(i, j, 52) * 14), Y + Math.floor(hash(i, j, 53) * 16));
    });

    // Trees, from the back to the front. None may cover the floor above it, so the first tiles below a clearing have bushes only.
    yield* tiles(2, 10, (ch, i, j) => {
      if (ch !== '#') return;
      const far = Math.min(3, outside[j][i] - 1), near = [-1, 0, 1].some(a => floor(i + a, j - 1));
      if (near || hash(i, j, 60) > (far ? 0.62 : 0.8)) return;
      const kind = Math.floor(hills(i, j, 4, 61) * 2.2 + hash(i, j, 62) * 2) % 4, side = +floor(i - 1, j) - +floor(i + 1, j); // leans away from the floor
      x.drawImage(trees[kind][Math.max(0, far)], Math.round((i + 0.5) * TILE - TREE.w / 2 + (side ? side * 8 : (hash(i, j, 63) - 0.5) * 14)), (j + 1) * TILE - TREE.h - (floor(i, j + 1) ? 2 : Math.floor(hash(i, j, 64) * 10)));
    });

    // Bushes along every edge. Those below the floor go in front of whoever stands there.
    const plant = (to: CanvasRenderingContext2D, px: number, py: number, n: number) => {
      const a = Math.round(px), b = Math.round(py), pick = hash(a, b, n), kind = Math.floor(hills(a, b, 70, 75) * 2 + hash(a, b, n + 3) * 2.4) % 4;
      const p = pick < 0.025 ? edging.rock : pick < 0.04 ? edging.log : pick < 0.06 ? edging.toadstools : edging.bushes[kind][pick < 0.4 ? 0 : pick < 0.8 ? 1 : 2];
      to.drawImage(p, Math.round(px - p.width / 2 + (hash(a, b, n + 1) - 0.5) * 9), Math.round(py - p.height / 2 + (hash(a, b, n + 2) - 0.5) * 6));
    };
    yield* tiles(2, 10, (ch, i, j) => {
      const X = i * TILE, Y = j * TILE;
      if (ch === '#') for (const k of [5, 16, 27]) {
        if (map[j + 1]?.[i] === '.' || map[j + 1]?.[i] === 'o') plant(x, X + k, Y + TILE - 9, 70);
        if (map[j][i + 1] === '.') plant(x, X + TILE - 11, Y + k, 71);
        if (map[j][i - 1] === '.') plant(x, X + 11, Y + k, 72);
        if (map[j - 1]?.[i] === '.') plant(fx, X + k, Y + 6, 73);
      }
      if (ch >= '1' && ch <= '4') for (const k of [2, 11, 21, 30]) { // along the slope, a little inside the wall
        const [px, py, to] = ch === '1' ? [k - 7, 32 - k - 7, x] as const : ch === '2' ? [k + 7, k - 7, x] as const : ch === '3' ? [k - 4, k + 4, fx] as const : [k + 4, 32 - k + 4, fx] as const;
        plant(to, X + px, Y + py, 74);
      }
    });
    return { ground, front };
  }

  const things = map.flatMap((row, j) => [...row].flatMap((ch, i) => (ch === 'o' ? [{ x: (i + 0.5) * T, y: (j + 0.5) * T, look: hash(i, j, 80) < 0.5 ? 'stump' : 'boulder' }] : [])));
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
// Draws the parts that every forest is made of. Call it once, before forest().
export function growForest(): Record<string, Picture> {
  trees = [0, 1, 2, 3].map(kind => [0, 1, 2, 3].map(far => tree(kind, [0, 0.35, 0.58, 0.72][far])));
  edging = { bushes: [0, 1, 2, 3].map(kind => [0, 1, 2].map(size => bush(kind, size))), rock: rock(), log: log(), toadstools: toadstools() };
  litters = [0, 1, 2, 3, 4].map(litter);
  return { stump: stump(), boulder: boulder(), mist: mist() };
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
