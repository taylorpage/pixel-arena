// The map in the corner of a dungeon. It shows only places that have been on screen, and fills in as you explore.
// The small one is round (style.css cuts it). The large one is not, because it shows the whole dungeon at once.
import { waiting, type Beetle } from '../shared/beetle.js';
import type { Biome, Dungeon } from '../shared/dungeon.js';
import { DIRS, H, T, W, type Player } from '../shared/rules.js';

const SMALL = { w: 46, h: 46 }, DOT = 4; // the part of the map in the corner, in tiles, and the size of a tile
const GROUND: Record<Biome, Record<string, string>> = { // half tiles count as edge
  forest: { '.': '#6f9a58', t: '#3d6b43', o: '#8d8a78', r: '#b9b3bd', edge: '#2f6b4a' },
  volcano: { '.': '#8a727a', t: '#54424c', o: '#5f4d57', r: '#c9bcc4', l: '#f98f2a', edge: '#a83c1c' },
};
const DARK = '#1d1024';

export class MiniMap {
  large = false;
  private dungeon: Dungeon | null = null;
  private land = document.createElement('canvas'); // one pixel for each tile seen so far
  private seen = new Set<number>();
  constructor(private canvas: HTMLCanvasElement) {}

  // Call once per drawn frame. view: the top left of the screen, in world pixels.
  draw(d: Dungeon, view: { x: number; y: number }, me: Player, opened: boolean[], monsters: Beetle[]) {
    const w = d.map[0].length, h = d.map.length;
    if (d !== this.dungeon) { this.dungeon = d; this.seen.clear(); this.land.width = w; this.land.height = h; this.large = false; }
    this.explore(d, view.x + W / 2, view.y + H / 2);

    const c = this.canvas, size = this.large ? { w, h } : SMALL;
    if (c.width !== size.w * DOT || c.height !== size.h * DOT) { c.width = size.w * DOT; c.height = size.h * DOT; }
    c.classList.toggle('large', this.large); c.classList.toggle('volcano', d.biome === 'volcano');
    const x = c.getContext('2d')!, at = (v: number) => Math.round((v / T) * DOT);
    const left = this.large ? 0 : at(me.x) - c.width / 2, top = this.large ? 0 : at(me.y) - c.height / 2;
    x.clearRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = false;
    x.drawImage(this.land, -left, -top, w * DOT, h * DOT);

    const found = (p: { x: number; y: number }) => this.seen.has(Math.floor(p.y / T) * w + Math.floor(p.x / T));
    const box = (p: { x: number; y: number }, dx: number, dy: number, bw: number, bh: number, color: string) => { x.fillStyle = color; x.fillRect(at(p.x) - left + dx, at(p.y) - top + dy, bw, bh); };
    d.chests.forEach((p, i) => {
      if (!found(p)) return;
      box(p, -6, -5, 12, 10, DARK); box(p, -5, -4, 10, 8, opened[i] ? '#6b5a4a' : '#f0c84e');
      if (!opened[i]) box(p, -1, -1, 2, 3, DARK);
    });
    if (found(d.exit)) { // steps going down
      box(d.exit, -8, -7, 16, 14, DARK);
      for (let k = 0; k < 3; k++) box(d.exit, -6 + k * 4, -5 + k * 3, 12 - k * 4, 3, ['#f6e9dc', '#cdb3c4', '#96809a'][k]);
    }
    const boss = monsters.find(b => b.boss && b.hp > 0);
    if (boss && (!waiting(boss) || found(boss))) { box(boss, -5, -5, 10, 10, DARK); box(boss, -4, -4, 8, 8, '#e2503f'); box(boss, -3, -2, 2, 2, DARK); box(boss, 1, -2, 2, 2, DARK); }

    // You: an arrow that points the way you face.
    const [dx, dy] = DIRS[me.face], px = at(me.x) - left, py = at(me.y) - top;
    x.beginPath();
    x.moveTo(px + dx * 8, py + dy * 8);
    x.lineTo(px - dx * 5 + dy * 6, py - dy * 5 + dx * 6);
    x.lineTo(px - dx * 5 - dy * 6, py - dy * 5 - dx * 6);
    x.closePath();
    x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = DARK; x.stroke();
    x.fillStyle = '#fff'; x.fill();
  }

  // Adds what is on screen now. The corners are a little round, so the end of what you know is not a hard rectangle.
  private explore({ map, biome }: Dungeon, cx: number, cy: number) {
    const x = this.land.getContext('2d')!, w = map[0].length, tx = cx / T - 0.5, ty = cy / T - 0.5, rx = W / T / 2 + 1, ry = H / T / 2 + 1;
    for (let j = Math.max(0, Math.ceil(ty - ry)); j <= Math.min(map.length - 1, ty + ry); j++) for (let i = Math.max(0, Math.ceil(tx - rx)); i <= Math.min(w - 1, tx + rx); i++) {
      if (this.seen.has(j * w + i) || ((i - tx) / rx) ** 4 + ((j - ty) / ry) ** 4 > 1) continue;
      this.seen.add(j * w + i);
      const beside = [-1, 0, 1].some(b => [-1, 0, 1].some(a => (map[j + b]?.[i + a] ?? '#') !== '#'));
      const color = GROUND[biome][map[j][i]] ?? (beside ? GROUND[biome].edge : '');
      if (color) { x.fillStyle = color; x.fillRect(i, j, 1, 1); } // deep forest stays empty
    }
  }
}
