import * as Phaser from 'phaser';
import type { FightEvent } from '../shared/fight.js';
import { BOSSES, angry, kindOf, likeOf, waiting, type Beetle } from '../shared/beetle.js';
import type { Biome, Dungeon } from '../shared/dungeon.js';
import { loadoutOf, wornItems, type Gear, type Rarity, type RunItem } from '../shared/items.js';
import { DIRS, H, RULES, T, TPS, W, stats, type Input, type Player } from '../shared/rules.js';
import { setStage, setupAccountUi } from './account.js';
import { BLADE, DETAIL, FORESTER, GIANT, HERO, RARITY_COLORS, SID, beetleFrames, blade, bossFrames, chest, drop, foresterFrames, heroFrames, itemIcon, room, shield, stairs } from './art.js';
import { MIST, PIECE, SIZES, TRUNK, fireflies, forest, growForest } from './forest.js';
import { GearView, itemName, wornText } from './gear.js';
import { refreshHome, renderHome, renderXp } from './home.js';
import { MiniMap } from './minimap.js';
import { NetGame } from './net.js';
import { LAVA, embers, growVolcano, volcano } from './volcano.js';
import { lavaBoulder, volcanoFrames, wolfFrames } from './volcano-monsters.js';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement>(id);
const SERVER = import.meta.env.VITE_SERVER ?? `ws://${location.hostname}:2567`;
const AUTH_FAILED = 525; // Colyseus ErrorCode.AUTH_FAILED
const ALREADY_PLAYING = 409; // see src/server/index.ts
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let net: NetGame | null = null;
let joining: NetGame | null = null; // still connecting; cleared by signing out
let characterName = '';
let shownXp = -1; // in the dungeon's meter
let biome: Biome = 'forest'; // which kind of dungeon to ask for
let inDungeon = false; // what the game page shows: a dungeon, or the arena

/* ---- keyboard and mouse ---- */
const KEYS: Record<string, string> = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', KeyJ: 'a', Space: 'a', KeyK: 'b', KeyL: 's', KeyE: 's', ShiftLeft: 'b', ShiftRight: 'b', Mouse0: 'a', Mouse2: 'b' };
const held = new Set<string>();
let tapped = false, tappedSpin = false; // so a very quick tap is never missed
addEventListener('keydown', e => {
  if (inDungeon && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !$('game-page').hidden && (e.code === 'KeyI' || (e.code === 'Escape' && menuOpen()))) {
    e.preventDefault(); toggleMenu(); return;
  }
  if (e.code === 'KeyM' && inDungeon && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !$('minimap').hidden && !menuOpen()) {
    e.preventDefault(); toggleMap(); return;
  }
  if (!KEYS[e.code] || menuOpen() || !$('over').hidden || (e.target as HTMLElement).tagName === 'INPUT') return;
  e.preventDefault(); held.add(e.code);
  if (KEYS[e.code] === 'a' && !e.repeat) tapped = true;
  if (KEYS[e.code] === 's' && !e.repeat) tappedSpin = true;
});
addEventListener('keyup', e => held.delete(e.code));
// Left and right click work on the game picture only. Letting go counts anywhere, in case the mouse has moved off it.
let clickedGame = false;
addEventListener('mousedown', e => {
  clickedGame = $('game').contains(e.target as Node);
  const code = `Mouse${e.button}`;
  if (!clickedGame || !KEYS[code] || !$('over').hidden) return;
  e.preventDefault(); // no text selection or dragging
  (document.activeElement as HTMLElement | null)?.blur(); // a focused slider would keep the keyboard to itself
  held.add(code);
  if (KEYS[code] === 'a') tapped = true;
});
addEventListener('mouseup', e => held.delete(`Mouse${e.button}`));
addEventListener('contextmenu', e => { if (clickedGame) e.preventDefault(); }); // so blocking does not open the browser's menu
addEventListener('blur', () => held.clear());
const on = (k: string) => [...held].some(c => KEYS[c] === k);
function read(): Input {
  const i = { x: +on('r') - +on('l'), y: +on('d') - +on('u'), attack: on('a') || tapped, block: on('b'), spin: on('s') || tappedSpin };
  tapped = tappedSpin = false;
  return i;
}

/* ---- sound ---- */
let audio: AudioContext | undefined;
function beep(from: number, time: number, to = from, type: OscillatorType = 'square') {
  if (!audio) return;
  const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time);
  v.gain.setValueAtTime(0.05, t); v.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(v).connect(audio.destination); o.start(t); o.stop(t + time);
}

// A low buzz that flutters and sinks. size: from 0 to 1.
function fart(size: number) {
  if (!audio) return;
  const o = audio.createOscillator(), flap = audio.createOscillator(), depth = audio.createGain(), v = audio.createGain(), low = audio.createBiquadFilter(), t = audio.currentTime, time = 0.2 + size * 0.7;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(150 - size * 60, t); o.frequency.linearRampToValueAtTime(115 - size * 60, t + time * 0.7); o.frequency.linearRampToValueAtTime(150 - size * 50, t + time);
  flap.type = 'square'; flap.frequency.setValueAtTime(34, t); flap.frequency.linearRampToValueAtTime(17, t + time); depth.gain.value = 26;
  low.type = 'lowpass'; low.frequency.value = 700;
  v.gain.setValueAtTime(0.05 + size * 0.06, t); v.gain.setValueAtTime(0.05 + size * 0.06, t + time * 0.8); v.gain.exponentialRampToValueAtTime(0.001, t + time);
  flap.connect(depth).connect(o.frequency); o.connect(low).connect(v).connect(audio.destination);
  for (const x of [o, flap]) { x.start(t); x.stop(t + time); }
}

/* ---- the arena and dungeons ---- */
const snap = (v: number) => Math.round(v * DETAIL) / DETAIL; // to the nearest pixel of the art
class Arena extends Phaser.Scene {
  heroes: Phaser.GameObjects.Image[] = []; beetles: Phaser.GameObjects.Image[] = []; chests: Phaser.GameObjects.Image[] = [];
  swords: Phaser.GameObjects.Image[] = []; shields: Phaser.GameObjects.Image[] = [];
  shown: Dungeon | null = null;
  bushes: Phaser.GameObjects.Image[] = []; drops: Phaser.GameObjects.Image[] = [];
  trees: Phaser.GameObjects.Image[] = []; // those of things that can hide someone
  things: Phaser.GameObjects.Image[] = []; // trees, stumps, boulders and ruins, in a dungeon
  woods: ReturnType<typeof forest> | ReturnType<typeof volcano> | null = null; lava: Phaser.GameObjects.TileSprite[] = []; pieces = new Map<string, Phaser.GameObjects.Image[]>(); // the parts of the forest near the player
  mist: Phaser.GameObjects.TileSprite[] = [];
  under!: Phaser.GameObjects.Graphics; over!: Phaser.GameObjects.Graphics;
  smelt = ''; toot = 0; // Sid's newest gas, and his last small one
  rocks: Phaser.GameObjects.Image[] = [];
  banner!: Phaser.GameObjects.Text; giant!: Phaser.GameObjects.Image; title!: Phaser.GameObjects.Text; met = 0; // when the boss first saw the player
  backdrop!: Phaser.GameObjects.Image; exit!: Phaser.GameObjects.Image;
  lastPos = [{ x: 0, y: 0, still: 0 }, { x: 0, y: 0, still: 0 }];

  create() {
    this.cameras.main.setOrigin(0).setZoom(DETAIL); // everything below is placed in world pixels
    this.textures.addCanvas('room', room());
    this.textures.addCanvas('stairs', stairs());
    for (const opened of [false, true]) this.textures.addCanvas(`chest-${opened}`, chest(opened));
    for (const kind of ['heart', 'coin'] as const) this.textures.addCanvas(`drop-${kind}`, drop(kind));
    for (const [frame, c] of beetleFrames()) this.textures.addCanvas(`beetle-${frame}`, c);
    for (const [frame, c] of foresterFrames()) this.textures.addCanvas(frame, c);
    for (const [who, frames] of [['sid', bossFrames()], ['wolf', wolfFrames()]] as const) for (const [frame, c] of frames) this.textures.addCanvas(`boss-${who}-${frame}`, c);
    this.textures.addCanvas('lava-boulder', lavaBoulder());
    this.rocks = [0, 1, 2, 3].map(() => this.add.image(0, 0, 'lava-boulder').setScale(1 / DETAIL).setVisible(false)); // the first is the one he holds
    this.giant = this.add.image(0, 0, 'boss-sid-front-0').setOrigin(GIANT.x / GIANT.w, GIANT.y / GIANT.h).setScale(1 / DETAIL).setVisible(false);
    this.backdrop = this.add.image(0, 0, 'room').setOrigin(0).setScale(1 / DETAIL);
    for (const [name, c] of Object.entries(growForest())) this.textures.addCanvas(name, c);
    // Shadows of clouds on the ground, and pale mist over everything.
    this.mist = ([[0x0c2030, 0.2, 2], [0xdcecd8, 0.13, 420]] as const).map(([tint, alpha, depth]) =>
      this.add.tileSprite(0, 0, W, H, 'mist').setOrigin(0).setScrollFactor(0).setTint(tint).setAlpha(alpha).setDepth(depth).setVisible(false));
    this.exit = this.add.image(0, 0, 'stairs').setScale(1 / DETAIL).setDepth(1).setVisible(false); // above the ground, which is drawn later
    this.under = this.add.graphics().setDepth(5);
    this.heroes = [0, 1].map(i => this.add.image(0, 0, `${this.look(i, {})}-down-0`).setOrigin(HERO.x / HERO.w, HERO.y / HERO.h).setScale(1 / DETAIL).setVisible(false));
    this.swords = [0, 1].map(() => this.add.image(0, 0, this.blade()).setOrigin(BLADE.x / BLADE.w, (BLADE.y + 0.5) / BLADE.h).setScale(1 / DETAIL).setVisible(false));
    this.shields = [0, 1].map(i => this.add.image(0, 0, this.shield(undefined, i, 'front', 'low')).setScale(1 / DETAIL).setVisible(false));
    this.over = this.add.graphics().setDepth(500);
    this.banner = this.add.text(W / 2, 62, '', { fontFamily: '"Pixelify Sans", monospace', fontSize: '26px', color: '#f6e9dc', stroke: '#1d1024', strokeThickness: 5, resolution: DETAIL }).setOrigin(0.5).setDepth(900).setScrollFactor(0);
    this.title = this.add.text(W / 2, H - 16, '', { fontFamily: '"Pixelify Sans", monospace', fontSize: '10px', color: '#f6e9dc', stroke: '#1d1024', strokeThickness: 3, resolution: DETAIL }).setOrigin(0.5).setDepth(900).setScrollFactor(0);
  }

  // Draws a fighter's pictures the first time an outfit is seen. Returns the start of their names.
  look(i: number, { head, chest, hands, feet, accessory1, accessory2 }: Gear) {
    const key = `hero${i}-${[head, chest, hands, feet, accessory1, accessory2].join()}`;
    if (!this.textures.exists(`${key}-down-0`)) {
      for (const [frame, c] of heroFrames(i, { head, chest, hands, feet, accessory1, accessory2 })) this.textures.addCanvas(`${key}-${frame}`, c);
    }
    return key;
  }

  blade(item?: string, rarity?: Rarity) {
    const key = `blade-${item}-${rarity}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, blade(item, rarity));
    return key;
  }
  shield(...of: Parameters<typeof shield>) {
    const key = `shield-${of.join()}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, shield(...of));
    return key;
  }

  // Shows a dungeon, or the arena when there is none.
  place(d: Dungeon | null) {
    this.shown = d; this.met = 0; this.smelt = '';
    this.backdrop.setVisible(!d);
    for (const key of [...this.pieces.keys()]) this.fell(key);
    this.growing.clear();
    const hot = d?.biome === 'volcano';
    if (hot && !this.lava.length) { // the first volcano
      for (const [name, c] of [...Object.entries(growVolcano()), ...volcanoFrames()]) this.textures.addCanvas(name, c);
      this.lava = ['lava-glow', 'lava-crust'].map((name, k) => this.add.tileSprite(0, 0, W, H, name).setOrigin(0).setScrollFactor(0).setTileScale(1 / DETAIL).setDepth(k - 2)); // under the ground
    }
    for (const l of this.lava) l.setVisible(hot);
    this.mist.forEach((m, k) => m.setTint(hot ? [0x140a10, 0x8a5a52][k] : [0x0c2030, 0xdcecd8][k]).setAlpha(hot ? [0.3, 0.12][k] : [0.2, 0.13][k])); // smoke
    this.woods = d && (hot ? volcano : forest)(d.map, d.ruins);
    for (const t of this.things) t.destroy();
    this.things = []; this.trees = [];
    for (const m of this.mist) m.setVisible(!!d);
    if (this.woods) {
      this.things = this.woods.things.map(t => this.add.image(t.x, t.y, t.look).setOrigin(0.5, t.foot).setScale(1 / DETAIL).setDepth(10 + t.y / 10));
      this.trees = this.things.filter(t => t.texture.key.startsWith('tree-'));
    }
    this.exit.setVisible(!!d).setPosition(d?.exit.x ?? 0, d?.exit.y ?? 0);
    for (const c of this.chests) c.destroy();
    this.chests = (d?.chests ?? []).map(c => this.add.image(c.x, c.y, 'chest-false').setScale(1 / DETAIL).setDepth(1));
    for (const b of this.bushes) b.destroy();
    this.bushes = (d?.bushes ?? []).map((b, i) => this.add.image(b.x + (i * 37) % 9 - 4, b.y + (i * 23) % 7 - 3, `${hot ? 'scorch' : 'shrub'}-${(i * 7 + (i >> 2)) % 3}`).setFlipX(i % 2 > 0).setOrigin(0.5, 0.62).setScale(1 / DETAIL).setDepth(10 + b.y / 10));
    this.cameras.main.setScroll(0, 0);
  }

  update(time: number, delta: number) {
    this.under.clear(); this.over.clear();
    for (const h of [...this.heroes, ...this.beetles, ...this.drops, ...this.swords, ...this.shields, ...this.rocks, this.giant, this.title]) h.setVisible(false);
    net?.update(read);
    const s = net?.snap, d = net?.dungeon ?? null;
    if (d !== this.shown) this.place(d);
    if (net && s) for (let i = 0; i < 2; i++) {
      const p = i === net.slot ? net.mine : net.foe;
      if (p) this.fighter(i, p, s.gear[i] ?? {}, s.rarity[i]?.weapon, time, s.phase === 'over' && s.winner === (d ? -1 : 1 - i) && p.hp <= 0);
    }
    s?.dungeon?.opened.forEach((opened, i) => this.chests[i]?.setTexture(`chest-${opened}`));
    for (const i of s?.dungeon?.cut ?? []) this.bushes[i]?.setTexture(d?.biome === 'volcano' ? 'ashes' : 'stubble').setOrigin(0.5).setDepth(1);
    s?.dungeon?.drops.forEach((at, i) => {
      const im = this.drops[i] ??= this.add.image(0, 0, 'drop-coin').setScale(1 / DETAIL), hop = calm.matches ? 0 : Math.abs(Math.sin(time / 260 + at.x)) * 2;
      this.under.fillStyle(0x1b0e20, 0.3).fillRect(at.x - 3, at.y + 3, 6, 2);
      im.setTexture(`drop-${at.kind}`).setPosition(at.x, snap(at.y - hop)).setDepth(9).setVisible(true);
    });
    $('minimap').hidden = $('open-map').hidden = !d || !net?.mine || s?.phase === 'over';
    if (d && net?.mine) { this.follow(net.mine, d.map); this.grow(); this.weather(time); this.reveal([net.mine, ...net.monsters.filter(b => b.hp > 0), ...(s?.dungeon?.drops ?? [])]); const { scrollX: x, scrollY: y } = this.cameras.main; minimap.draw(d, { x, y }, net.mine, s?.dungeon?.opened ?? [], net.monsters); }
    net?.monsters.forEach((b, i) => (b.boss ? this.boss(b, time) : b.kind ? this.forester(i, b, time) : this.beetle(i, b, time)));
    const lord = net?.monsters.find(b => b.boss && b.hp > 0), intro = d && this.met && time - this.met < 2200 && lord;
    this.banner.setText(s?.phase === 'count' ? String(Math.ceil(s.t / 50)) : intro ? BOSSES[intro.boss!].name : '').setFontSize(intro ? 20 : 26).setY(intro ? 140 : 62);
    hud();
  }

  follow(p: Player, map: string[]) {
    const at = (p: number, view: number, size: number) => snap(Math.max(0, Math.min(size - view, p - view / 2)));
    this.cameras.main.setScroll(at(p.x, W, map[0].length * T), at(p.y, H, map.length * T));
  }

  // Trees turn see-through while someone, or something to pick up, is behind their branches.
  reveal(all: { x: number; y: number }[]) {
    for (const t of this.trees) {
      const size = SIZES[+t.texture.key.slice(-1)];
      const hides = all.some(p => Math.abs(p.x - t.x) < 20 * size + 4 && p.y < t.y && p.y > t.y - (TRUNK.y / DETAIL) * size - 4);
      t.setAlpha(hides ? 0.4 : 1);
    }
  }

  // Draws the pieces of forest on screen at once, and those just outside it a little per frame, before they are needed.
  growing = new Map<string, ReturnType<ReturnType<typeof forest>['piece']>>(); // not finished yet
  grow() {
    const { scrollX, scrollY } = this.cameras.main, SIZE = PIECE * T, near = 130; // in world pixels
    const span = (at: number, view: number, more: number) => { const all = []; for (let k = Math.floor((at - more) / SIZE); k <= (at + view + more - 1) / SIZE; k++) if (k >= 0) all.push(k); return all; };
    const around = (more: number) => span(scrollY, H, more).flatMap(j => span(scrollX, W, more).map(i => [i, j]));
    const plant = ([i, j]: number[], now: boolean) => { // now: all of it, however long it takes
      const key = `${i},${j}`;
      if (!this.woods || this.pieces.has(key)) return false;
      const job = this.growing.get(key) ?? this.woods.piece(i, j);
      this.growing.set(key, job);
      let step = job.next();
      while (now && !step.done) step = job.next();
      if (!step.done) return true;
      this.growing.delete(key);
      const { ground, front } = step.value;
      this.pieces.set(key, ([['ground', ground, 0], ['front', front, 400]] as const).map(([name, c, depth]) => {
        this.textures.addCanvas(`${name}-${key}`, c);
        return this.add.image(i * SIZE, j * SIZE, `${name}-${key}`).setOrigin(0).setScale(1 / DETAIL).setDepth(depth);
      }));
      return true;
    };
    for (const at of around(0)) plant(at, true);
    around(near).some(at => plant(at, false));
    for (const key of [...this.pieces.keys()]) {
      const [i, j] = key.split(',').map(Number);
      if (Math.abs((i + 0.5) * SIZE - scrollX - W / 2) > 2.5 * SIZE || Math.abs((j + 0.5) * SIZE - scrollY - H / 2) > 2.5 * SIZE) this.fell(key);
    }
  }
  fell(key: string) {
    for (const im of this.pieces.get(key) ?? []) { const name = im.texture.key; im.destroy(); this.textures.remove(name); }
    this.pieces.delete(key);
  }

  // The mist drifts over the forest, not with the camera. It stands still for people who asked for less motion.
  weather(time: number) {
    const { scrollX, scrollY } = this.cameras.main, t = calm.matches ? 0 : time / 1000;
    this.mist.forEach((m, k) => {
      const scale = k ? 1 : 1.5; // in world pixels for each one of the picture
      m.setTileScale(scale).setTilePosition((((scrollX + t * (k ? 7 : 4)) / scale) % MIST), (((scrollY + t * (k ? 2 : 3)) / scale) % MIST));
    });
    if (this.woods && 'boils' in this.woods) { this.heat(this.woods, t); return; }
    for (const f of fireflies(scrollX, scrollY, W, H, calm.matches ? 0 : time)) {
      this.over.fillStyle(0xf8f08a, 0.22 * f.glow).fillRect(snap(f.x) - 1, snap(f.y) - 1, 3, 3);
      this.over.fillStyle(0xfdf7c0, f.glow).fillRect(snap(f.x), snap(f.y), 1, 1);
    }
  }

  // The volcano: moving lava, bubbles that burst, smoke from the vents, and embers and ash in the air. t: in seconds.
  heat({ boils, vents }: ReturnType<typeof volcano>, t: number) {
    const { scrollX, scrollY } = this.cameras.main, seen = (p: { x: number; y: number }, more: number) => p.x > scrollX - more && p.x < scrollX + W + more && p.y > scrollY - more && p.y < scrollY + H + more;
    this.lava.forEach((l, k) => l.setTilePosition((scrollX * DETAIL + Math.floor(t * (k ? 5 : -7))) % LAVA, (scrollY * DETAIL + Math.floor(t * (k ? 3 : 5))) % LAVA));
    for (const b of boils) {
      const at = (t / (2.5 + b.n * 4) + b.n * 7) % 1 * 3; // it does something for a third of the time
      if (at >= 1 || !seen(b, 20)) continue;
      const x = snap(b.x), y = snap(b.y), r = 1 + at * 4;
      if (at < 0.6) this.under.fillStyle(0xd4511a).fillEllipse(x, y, r * 2.4, r * 1.7).fillStyle(0xffc94a).fillEllipse(x, y - 0.5, r * 1.8, r * 1.2).fillStyle(0xfff0a0).fillRect(x - 1, snap(y - r * 0.4), 1.5, 1);
      else this.under.lineStyle(1, 0xffc94a, (1 - at) * 2.5).strokeEllipse(x, y, r * 3.4, r * 2);
      if (b.n < 0.45 && at > 0.5) for (let k = 0; k < 5; k++) { // drops fly out
        const u = (at - 0.5) * 2, dx = (k - 2) * 6 * u, up = (14 + (k % 3) * 8) * 4 * u * (1 - u);
        this.under.fillStyle(k % 2 ? 0xf98f2a : 0xffc94a).fillRect(snap(x + dx), snap(y - up), 2, 2);
      }
    }
    for (const v of vents) if (seen(v, 50)) for (let k = 0; k < 5; k++) {
      const u = (t / 3.4 + k / 5 + v.x) % 1, size = Math.round(3 + u * 8);
      this.over.fillStyle(u < 0.12 ? 0xf98f2a : 0x6d5d66, (1 - u) * 0.5).fillRect(snap(v.x + Math.sin(u * 5 + k) * 3 + u * 9 - size / 2), snap(v.y - u * 42 - size / 2), size, size);
    }
    for (const e of embers(scrollX, scrollY, W, H, t * 1000)) {
      if (e.ash) { this.over.fillStyle(0xb8a8a8, 0.55 * e.glow).fillRect(snap(e.x), snap(e.y), 1.5, 1); continue; }
      this.over.fillStyle(0xf98f2a, 0.25 * e.glow).fillRect(snap(e.x) - 1, snap(e.y) - 1, 3, 3).fillStyle(0xffd98a, e.glow).fillRect(snap(e.x), snap(e.y), 1, 1);
    }
  }

  beetle(i: number, b: Beetle, time: number) {
    if (b.hp <= 0) return;
    const im = (this.beetles[i] ??= this.add.image(0, 0, 'beetle-front').setScale(1 / DETAIL)).setOrigin(0.5, 14 / 26).setFlipX(false);
    const ready = b.mode === 'ready', shake = ready && !calm.matches ? (Math.floor(time / 33) % 2 ? 1 : -1) : 0;
    const x = snap(b.x) + shake, y = snap(b.y), [dx, dy] = DIRS[b.face];
    im.setTexture(`beetle-${b.flash > 3 ? 'white' : b.face === 'up' ? 'back' : 'front'}`).setPosition(x, y).setVisible(true).setDepth(10 + y / 10);
    const px = (g: Phaser.GameObjects.Graphics, c: number, a: number, b: number, w: number, h: number) => g.fillStyle(c).fillRect(snap(a), snap(b), w, h);
    this.under.fillStyle(0x1b0e20, 0.3).fillRect(x - 7, y + 3, 14, 5);
    const back = b.face === 'up' ? this.under : this.over;
    for (const edge of [0.5, 0]) for (let k = 0; k < 14; k++) { // the horn: its outline, then its color
      const w = 4 - Math.floor(k / 3) * 0.5, color = ready ? 0xff8d7d : k % 4 === 3 ? 0xcfb48f : 0xf3e3c3;
      px(back, edge ? 0x1d1024 : color, x + dx * (6 + k / 2) - w / 2 - edge, y + dy * (4 + k / 2) - w / 2 - edge, w + 2 * edge, w + 2 * edge);
    }
    this.signs(b, x, y, 11, time);
  }
  // Over a monster's head: the warning, the stars and its health. high: where its head is.
  signs(b: Beetle, x: number, y: number, high: number, time: number) {
    const px = (c: number, a: number, b: number, w: number, h: number) => this.over.fillStyle(c).fillRect(snap(a), snap(b), w, h);
    if (b.mode === 'ready' || b.mode === 'slam') { px(0x1d1024, x - 2, y - high - 11, 4, 10); px(0xe2503f, x - 1, y - high - 10, 2, 5); px(0xe2503f, x - 1, y - high - 4, 2, 2); }
    if (b.mode === 'stun') this.dizzy(x, y - high + 1, time);
    if (b.hp < b.max) { px(0x1d1024, x - 9, y - high, 18, 4); px(0xa57ae0, x - 8, y - high + 1, Math.ceil((16 * b.hp) / b.max), 2); }
  }

  forester(i: number, b: Beetle, time: number) {
    if (b.hp <= 0 || !b.kind) return;
    const im = (this.beetles[i] ??= this.add.image(0, 0, 'beetle-front').setScale(1 / DETAIL)).setOrigin(0.5, FORESTER.y / FORESTER.h);
    const warn = b.mode === 'ready' || b.mode === 'slam', shake = warn && !calm.matches ? (Math.floor(time / 33) % 2 ? 0.5 : -0.5) : 0, K = kindOf(b), like = likeOf(b.kind);
    const hop = like === 'sporeling' && b.mode === 'charge' ? Math.sin((Math.PI * b.t) / K.chargeTicks) * 7 : like === 'bat' ? 6 + (calm.matches || b.mode === 'charge' ? 0 : Math.sin(time / 160 + i) * 2) : 0, x = snap(b.x) + shake, y = snap(b.y);
    const frame = warn ? 2 : b.mode === 'charge' || like === 'bat' || (b.mode === 'walk' && net?.mine && Math.hypot(b.x - net.mine.x, b.y - net.mine.y) < K.sight) ? Math.floor((time + i * 90) / (b.mode === 'charge' ? 70 : like === 'bat' ? 120 : 170)) % 2 : 0;
    if (b.face === 'left' || b.face === 'right') im.setFlipX(b.face === 'left'); // up and down keep the side it had
    im.setTexture(`${b.kind}-${frame}${b.flash > 3 ? '-white' : ''}`).setPosition(x, snap(y - hop)).setVisible(true).setDepth(10 + y / 10);
    this.under.fillStyle(0x1b0e20, 0.3).fillRect(x - 7, y + 3, 14, 3);
    if (b.mode === 'slam') this.slam(b);
    this.signs(b, x, y - hop, like === 'bear' ? 18 : 14, time);
  }
  // The circle a slam will reach. It fills up until the blow lands.
  slam(b: Beetle) {
    const { slam, slamTicks } = kindOf(b); this.ring(b.x, b.y, slam, Math.max(0, 1 - b.t / (slamTicks * (angry(b) ? kindOf(b).angry : 1))));
  }
  ring(x: number, y: number, r: number, done: number) {
    this.under.fillStyle(0xe2503f, 0.25).fillCircle(x, y, r).fillStyle(0xe2503f, 0.35).fillCircle(x, y, r * done).lineStyle(1, 0xff8d7d).strokeCircle(x, y, r);
  }

  boss(b: Beetle, time: number) {
    if (b.hp <= 0) return;
    const warn = b.mode === 'ready' || b.mode === 'slam', shake = warn && !calm.matches ? (Math.floor(time / 33) % 2 ? 1 : -1) : 0;
    const x = snap(b.x) + shake, y = snap(b.y), mad = angry(b);
    // The wolf squats his boulder: at his ease until he sees you, and twice before each throw.
    const wolf = b.boss === 'wolf', at = wolf ? GIANT : SID, B = kindOf(b), reps = waiting(b) ? time / 500 : b.mode === 'lift' ? (1 - b.t / (B.lift * (mad ? kindOf(b).angry : 1))) * 4 + 1 : 0;
    const squats = wolf && (waiting(b) || b.mode === 'lift'), low = squats && Math.floor(reps) % 2 === 1 && !(calm.matches && waiting(b));
    const pose = squats ? (low ? 'low' : 'up') : b.mode === 'slam' ? 'up' : b.mode === 'walk' || b.mode === 'charge' ? Math.floor(time / (b.mode === 'charge' ? 70 : 160)) % 4 : 0;
    this.giant.setTexture(`boss-${b.boss}-${b.face === 'up' ? 'back' : 'front'}-${pose}${b.flash > 3 ? '-white' : ''}`).setOrigin(at.x / at.w, at.y / at.h).setPosition(x, y).setVisible(true).setDepth(10 + y / 10);
    if (wolf) this.stench([], time); else this.gas(b, time);
    if (mad) this.giant.setTint(0xffa090); else this.giant.clearTint();
    this.under.fillStyle(0x1b0e20, 0.35).fillEllipse(x, y + 4, wolf ? 34 : 46, wolf ? 11 : 13);
    if (wolf && (squats || b.mode === 'slam')) this.rocks[0].setPosition(x, y - (low ? 42.5 : 48)).setRotation(0).setVisible(true).setDepth(10 + y / 10 + 0.01);
    b.rocks?.forEach((r, i) => { // in the air: up, over and down onto its circle
      const u = Math.max(0, Math.min(1, 1 - r.t / B.flight)), rx = r.x + (r.tx - r.x) * u, ry = r.y + (r.ty - r.y) * u, high = 48 * (1 - u) + Math.sin(Math.PI * u) * 46;
      this.ring(r.tx, r.ty, B.blast, u);
      this.under.fillStyle(0x1b0e20, 0.35).fillEllipse(rx, ry, 10 + 14 * u, 5 + 6 * u);
      this.rocks[i + 1]?.setPosition(snap(rx), snap(ry - high)).setRotation(calm.matches ? 0 : Math.floor(u * 12) * 0.5).setVisible(true).setDepth(450);
    });
    if (b.mode === 'slam') this.slam(b);
    if (b.mode === 'ready') { this.over.fillStyle(0x1d1024).fillRect(x - 3, y - 56, 6, 14).fillStyle(0xe2503f).fillRect(x - 2, y - 55, 4, 7).fillRect(x - 2, y - 46, 4, 3); }
    if (b.mode === 'stun') this.dizzy(x, y - 40, time);
    // His health along the bottom of the screen, once he has seen you and while you are near.
    if (waiting(b) || !net?.mine || Math.hypot(b.x - net.mine.x, b.y - net.mine.y) > 240) return;
    this.met ||= time; this.title.setText(BOSSES[b.boss!].name);
    const { scrollX, scrollY } = this.cameras.main, left = scrollX + 40, top = scrollY + H - 10;
    this.over.fillStyle(0x1d1024).fillRect(left - 1, top - 1, W - 78, 6).fillStyle(0x4b2d50).fillRect(left, top, W - 80, 4).fillStyle(mad ? 0xff8d3f : 0xe2503f).fillRect(left, top, Math.ceil(((W - 80) * b.hp) / b.max), 4);
    this.title.setVisible(time - this.met >= 2200); // until then it is in big letters
  }

  gas(b: Beetle, time: number) {
    const all = b.gas ?? [], last = all.at(-1), key = last ? `${last.x},${last.y}` : '';
    if (last && key !== this.smelt && last.t > kindOf(b).gasTicks - 20) { // a new one
      const big = last.r > 24;
      fart(big ? 1 : last.r / 40);
      if (last.r > 16) this.burst({ x: last.x, y: last.y }, 0xd3e05a, big ? 'PFFFRRRT!' : 'PFFT', big ? 0.012 : 0);
    }
    if (last) this.smelt = key;
    // Now and then a small one, for show, while he waits.
    const near = net?.mine ? Math.hypot(b.x - net.mine.x, b.y - net.mine.y) : 999, n = Math.floor(time / 3200);
    if (waiting(b) && near < 170 && n !== this.toot) { this.toot = n; fart(0.12); this.burst({ x: b.x + 14, y: b.y }, 0xd3e05a, 'pft', 0); }
    this.stench(all, time);
  }
  // Clouds that wobble and thin out. The ring shows where they hurt.
  stench(all: { x: number; y: number; r: number; t: number }[], time: number) {
    const t = calm.matches ? 0 : time / 1000;
    for (const g of all) {
      const thin = Math.min(1, g.t / 40);
      this.under.fillStyle(0xb9c936, 0.3 * thin).fillCircle(g.x, g.y, g.r).lineStyle(1, 0xe6f08a, 0.7 * thin).strokeCircle(g.x, g.y, g.r);
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + t * (k % 2 ? 0.5 : -0.4) + g.x, d = g.r * (k ? 0.55 : 0), size = g.r * (0.34 + 0.07 * Math.sin(t * 2 + k)), x = snap(g.x + Math.cos(a) * d), y = snap(g.y + Math.sin(a) * d * 0.9);
        this.over.fillStyle(k % 3 ? 0xc6d64a : 0x94a62c, 0.3 * thin).fillCircle(x, y, size).fillStyle(0xeef5a8, 0.22 * thin).fillCircle(x - size * 0.25, y - size * 0.3, size * 0.5);
      }
    }
  }

  dizzy(x: number, y: number, time: number) {
    for (let k = 0; k < 3; k++) {
      const a = time / 160 + k * 2.1;
      this.over.fillStyle(0xf8e26a).fillRect(snap(x + Math.cos(a) * 8), snap(y + Math.sin(a) * 3), 2, 2);
    }
  }

  fighter(i: number, p: Player, gear: Gear, weapon: Rarity | undefined, time: number, dead: boolean) {
    if (dead) return;
    const spun = p.spin && p.swing ? Math.min(1, p.swing / (RULES.windup + RULES.active)) : 0; // how much of a spin attack is done
    const ahead = Math.atan2(DIRS[p.face][1], DIRS[p.face][0]);
    if (spun) p = { ...p, face: (['right', 'down', 'left', 'up'] as const)[(Math.round(ahead / (Math.PI / 2)) + 4 + Math.floor(spun * 4)) % 4] }; // he turns with it
    const x = snap(p.x), y = snap(p.y), depth = 10 + y / 10, last = this.lastPos[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 0.15) last.still = 0; else last.still++;
    last.x = p.x; last.y = p.y;
    const frame = last.still < 5 ? Math.floor(time / (p.blocking ? 190 : 110)) % 4 : 0;
    const flash = p.safe > 4 && Math.floor(time / 50) % 2 === 0;
    this.heroes[i].setTexture(`${this.look(i, gear)}-${p.face}-${frame}`).setPosition(x, y).setVisible(!flash).setDepth(depth); // lower on screen is in front
    this.under.fillStyle(0x1b0e20, 0.3).fillRect(x - 6.5, y + 4, 13, 4);
    if (flash) return;
    const [dx, dy] = DIRS[p.face], held = p.face === 'up' ? depth - 0.04 : depth + 0.04; // gear is behind you when you face away
    if (p.shield) {
      const up = p.blocking, view = dx ? 'side' : dy < 0 ? 'back' : 'front';
      this.shields[i].setTexture(this.shield(gear.shield, i, view, p.broken ? 'broken' : up ? 'up' : 'low')).setFlipX(dx < 0).setVisible(true).setDepth(held + 0.01)
        .setPosition(snap(x + dx * (up ? 8 : 6) + (dy && !up ? -6 * dy : 0)), snap(y + dy * (up ? (dy < 0 ? 13 : 6) : 2) + (dx ? 2 : 1)));
    }
    const all = RULES.windup + RULES.active, sword = this.swords[i].setTexture(this.blade(gear.weapon, weapon)).setVisible(true).setDepth(held);
    if (spun && p.swing <= all + 4) {
      const a = ahead + spun * Math.PI * 2;
      sword.setPosition(x + Math.cos(a) * 6, y + Math.sin(a) * 6).setRotation(a);
      for (const [r, w, alpha] of [[RULES.spinReach, 2, 0.9], [RULES.spinReach - 3, 4, 0.35]]) this.over.lineStyle(w, 0x9fd4ff, alpha * (p.swing > all ? 0.5 : 1)).beginPath().arc(x, y, r, a - Math.min(4.5, spun * 6.28), a).strokePath();
    } else if (p.swing && p.swing <= all + 4) {
      const a = Math.atan2(dy, dx) - 1.3 + Math.min(1, p.swing / all) * 2.4;
      sword.setPosition(x + Math.cos(a) * 6, y + Math.sin(a) * 6).setRotation(a);
    } else if (dx) sword.setPosition(x + dx * 2, y + 4).setRotation(dx > 0 ? -0.45 : Math.PI + 0.45); // at rest, pointing ahead, clear of the face
    else sword.setPosition(x + dy * 7.5, y + 1.5).setRotation(-Math.PI / 2 + dy * 0.2);
    if (p.stagger) this.dizzy(x, y - 12, time);
  }

  burst(p: { x: number; y: number }, color: number, text: string, shake: number, stay = 700) {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.28, d = 12 + (k % 3) * 6;
      const dot = this.add.rectangle(p.x, p.y, 2, 2, color).setDepth(600);
      this.tweens.add({ targets: dot, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, alpha: 0, duration: 320, onComplete: () => dot.destroy() });
    }
    const t = this.add.text(p.x, p.y - 14, text, { fontFamily: '"Pixelify Sans", monospace', fontSize: '10px', color: '#' + color.toString(16).padStart(6, '0'), stroke: '#1d1024', strokeThickness: 2, resolution: DETAIL }).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: t, y: t.y - 14, duration: stay, onComplete: () => t.destroy() });
    if (shake && !calm.matches) this.cameras.main.shake(100, shake);
  }

  event(e: FightEvent) {
    if (e.x !== undefined && e.y !== undefined) { this.monsterEvent(e, { x: e.x, y: e.y }); return; }
    const p = net && (e.who === net.slot ? net.mine : net.foe);
    if (e.type === 'swing' && p?.spin) beep(300, 0.3, 900, 'triangle');
    else if (e.type === 'swing') beep(420, 0.08, 180, 'triangle');
    else if (e.type === 'start') beep(500, 0.2, 900);
    else if (e.type === 'end') beep(300, 0.5, net && e.who === net.slot ? 900 : 60);
    else if (p && e.type === 'hurt') { this.burst(p, 0xff9a8a, `-${e.n}`, 0.008); beep(180, 0.18, 60, 'sawtooth'); }
    else if (p && e.type === 'heal') this.burst(p, 0x8fe08a, `+${e.n}`, 0);
    else if (p && e.type === 'level') { this.burst({ x: p.x, y: p.y - 10 }, 0xf8e26a, `LEVEL ${e.n}`, 0); beep(400, 0.6, 1400, 'triangle'); }
    else if (p && e.type === 'revive') { this.burst(p, 0xffb14a, 'SECOND LIFE', 0.01, 1600); beep(200, 0.8, 1400, 'triangle'); }
    else if (p && e.type === 'block') { this.burst(p, 0xf8e26a, 'BLOCK', 0.004); beep(900, 0.12, 500); }
    else if (p && e.type === 'break') { this.burst(p, 0xffffff, 'GUARD BREAK', 0.01); beep(700, 0.35, 80); }
  }

  // The item itself rises out of the chest.
  found(at: { x: number; y: number }, item: string, rarity: Rarity) {
    const key = `icon-${item}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, itemIcon(item));
    const im = this.add.image(at.x, at.y - 6, key).setDepth(650);
    this.tweens.add({ targets: im, y: at.y - 22, duration: 500, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: im, alpha: 0, delay: 1300, duration: 300, onComplete: () => im.destroy() });
    this.burst({ x: at.x, y: at.y - 20 }, parseInt(RARITY_COLORS[rarity].slice(1), 16), itemName(item), 0, 1600);
    beep(500, 0.5, 1500, 'triangle');
  }

  monsterEvent({ type, n, item, rarity = 'common' }: FightEvent, at: { x: number; y: number }) {
    const bits = this.shown?.biome === 'volcano' ? 0xf98f2a : 0x86c060; // what flies off plants and walls
    if (type === 'hit') { this.burst(at, 0xffffff, `${n}`, 0); beep(200, 0.12, 90); }
    else if (type === 'crack') { this.burst(at, 0xf8e26a, `${n}`, 0.004); beep(260, 0.16, 90); }
    else if (type === 'crit') { this.burst(at, 0xffb14a, `${n}!`, 0.008); beep(340, 0.2, 90); }
    else if (type === 'dead') { this.burst(at, 0xa57ae0, `+${n} XP`, 0.008); beep(300, 0.4, 900); }
    else if (type === 'loot' && item) this.found(at, item, rarity);
    else if (type === 'chest') { this.burst(at, 0xff9ab0, `+${n} MAX HEALTH`, 0); beep(500, 0.4, 1200, 'triangle'); }
    else if (type === 'cut') { this.burst(at, bits, '', 0); beep(700, 0.07, 250, 'triangle'); }
    else if (type === 'coin') { this.burst(at, 0xf0c84e, `+${n} GOLD`, 0); beep(990, 0.18, 1320); }
    else if (type === 'wall') { this.burst(at, bits, '', 0.004); beep(80, 0.15, 50); }
    else if (type === 'slam' && net?.monsters.some(b => b.boss === 'sid' && Math.hypot(b.x - at.x, b.y - at.y) < 6)) return; // gas() shows his
    else if (type === 'slam') { this.burst(at, this.shown?.biome === 'volcano' ? 0xf98f2a : 0xd9b080, 'BOOM', 0.015); beep(90, 0.4, 35, 'sawtooth'); }
    else if (type === 'ready') beep(110, 0.2, 160);
    else if (type === 'charge') beep(160, 0.3, 70, 'sawtooth');
  }
}

const arena = new Arena('arena');
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W * DETAIL, height: H * DETAIL, pixelArt: true, backgroundColor: '#1b0e20', banner: false,
  scale: { mode: Phaser.Scale.FIT }, input: { keyboard: false }, audio: { noAudio: true }, scene: arena,
});

/* ---- page around the game ---- */
const shownGear = ['', '']; // so the lists are only made again when gear changes
function hud() {
  const s = net?.snap;
  for (let i = 0; i < 2; i++) {
    const p = s?.players[i], box = $(`p${i}`), set = (q: string, v: number) => { box.querySelector<HTMLElement>(q)!.style.width = v * 100 + '%'; };
    const name = s?.names[i] ?? (i ? 'Blue' : 'Red');
    box.querySelector('.who')!.textContent = name + (net && net.slot === i ? ' (you)' : '') + (p && !s?.dungeon ? `, level ${p.level}` : '');
    box.querySelector('.hp')!.textContent = !p ? '' : p.endless ? 'Unlimited' : `${p.hp} / ${p.max}`;
    box.querySelector<HTMLElement>('.mana')!.hidden = !p?.maxMana;
    if (p?.maxMana) { set('.mana .bar i', p.mana / p.maxMana); box.querySelector('.mp')!.textContent = `${Math.floor(p.mana)} / ${p.maxMana}`; box.querySelector('.mana')!.classList.toggle('low', p.mana < RULES.spinCost); }
    set('.bar i', p ? p.hp / p.max : 0); set('.guard i', p?.shield ? p.guard / RULES.guard : 0);
    const gear = (p && s?.gear[i]) || {}, rarity = (p && s?.rarity[i]) || {}, worn = JSON.stringify([gear, rarity, !!s?.dungeon]);
    if (worn !== shownGear[i]) { shownGear[i] = worn; $(`worn${i}`).replaceChildren(...wornText(gear, rarity, !!s?.dungeon)); }
    box.querySelector('.guard')!.classList.toggle('broken', !!p?.broken);
  }
  if (!net || !s) return;
  if (s.dungeon) {
    if (menuOpen() && (s.phase === 'over' || s.dungeon.seed !== menuSeed)) closeMenu(); // it ended as the menu opened
    $('open-menu').hidden = s.phase === 'over';
    const { seed, monsters, opened, loot, gold, xp, total, level } = s.dungeon, items = [...loot.map(itemName), ...(gold ? [`${gold} gold`] : [])].join(', ');
    if (total !== shownXp) {
      shownXp = total;
      $('dungeon-level').textContent = `Level ${level}`;
      renderXp(total, $('dungeon-xp-bar'), $('dungeon-xp-text'));
    }
    const count = (n: number, what: string) => `${n || 'no'} ${what}${n === 1 ? '' : 's'}`;
    $('dungeon-seed').textContent = `${s.dungeon.biome === 'volcano' ? 'Volcano' : 'Forest'} number ${seed}. Still to find: ${monsters.some(b => b.boss && b.hp > 0) ? 'the boss, ' : ''}${count(monsters.filter(b => b.hp > 0 && !b.boss).length, 'monster')}, ${count(opened.filter(o => !o).length, 'chest')} and the stairs.`;
    $('dungeon-loot').textContent = !items ? 'No gear or gold found yet.'
      : s.phase !== 'over' ? `Carrying: ${items}. Take the stairs to keep it.` : s.winner === 0 ? `Kept: ${items}.` : `Lost: ${items}.`;
    if (s.phase !== 'over') { show('', '', ''); return; }
    const gear = !items ? '' : s.winner === 0 ? ` You kept: ${items}.` : ` You lost: ${items}.`;
    const gained = level > s.players[0]!.level ? ` You reached level ${level}. Your new strength counts from the next dungeon.` : '';
    show(s.winner === 0 ? 'You found the way out' : 'You fell', `You earned ${xp} XP.${gear}${gained}`, 'New dungeon');
    return;
  }
  const me = net.slot, result = s.winner < 0 ? 'Draw' : s.winner === me ? 'You win' : 'You lost';
  const [title, text, button] =
    s.phase === 'wait' ? ['Waiting for an opponent', 'The fight starts when another player joins.', '']
    : s.phase !== 'over' ? ['', '', '']
    : s.left ? [result, 'Your opponent left. Waiting for the next one.', '']
    : [result, s.ready[me] ? 'Waiting for the other player.' : s.ready[1 - me] ? 'The other player wants a rematch.' : '', s.ready[me] ? '' : 'Rematch'];
  show(title, text, button);
}
// Gear and gold are lost by leaving before the stairs, so ask first.
const giveUpLoot = () => {
  const s = net?.snap, d = s?.dungeon;
  return !d || s.phase === 'over' || (!d.loot.length && !d.gold) || confirm('Leave now? You will lose the gear and gold you found in this dungeon.');
};
let shownAt = 0;
function show(title: string, text: string, button: string) {
  const o = $('over');
  if (o.hidden !== !title) { o.hidden = !title; held.clear(); shownAt = performance.now(); }
  $('title').textContent = title; $('text').textContent = text;
  const b = $('go'); if (b.textContent !== button && button) b.textContent = button; b.hidden = !button;
}

/* ---- the gear menu, in dungeons ---- */
let menuSeed = 0; // the dungeon it was opened in
let changed: RunItem | null = null; // waiting for the server to move this
const menu = new GearView('menu', 'Your backpack is empty. Open chests to find gear.', (item, to) => {
  changed = item; menu.busy = true; menu.say(''); menu.render();
  net?.equip(item.id, to);
});
const menuOpen = () => !$('gear-menu').hidden;
function toggleMenu() {
  if (menuOpen()) { closeMenu(); return; }
  if (!net?.snap?.dungeon || net.snap.phase !== 'fight') return;
  menuSeed = net.snap.dungeon.seed;
  net.pause(true); // the server answers with the items, which opens the menu
}
function showItems(items: RunItem[]) {
  const p = net?.snap?.players[net.slot];
  if (!p) return;
  const { level } = p, moved = changed && items.find(i => i.id === changed!.id);
  // The last snapshot can be older than these items, so take hearts from the pair that came together.
  const before = wornItems(net!.snap!.gear[net!.slot] ?? {}, net!.snap!.rarity[net!.slot] ?? {});
  const hearts = p.max - stats(level, loadoutOf({ level, items: before })).hp;
  if (!menuOpen()) { menu.clear(); $('gear-menu').hidden = false; held.clear(); tapped = tappedSpin = false; }
  menu.busy = false;
  if (moved) menu.say(`${itemName(moved.key)} ${moved.slot ? 'equipped' : 'taken off'}.`);
  menu.show({ level, items, hearts });
  if (moved) menu.focus(moved.id);
  changed = null;
}
function closeMenu() {
  $('gear-menu').hidden = true;
  changed = null; held.clear(); tapped = tappedSpin = false;
  net?.pause(false);
}
const minimap = new MiniMap($<HTMLCanvasElement>('minimap'));
const toggleMap = () => { minimap.large = !minimap.large; };
$('open-map').onclick = () => { $('open-map').blur(); if (!menuOpen()) toggleMap(); };
$('open-menu').onclick = () => { $('open-menu').blur(); toggleMenu(); };
$('close-menu').onclick = closeMenu;

$('go').onclick = play;
async function play() {
  if (net && !$('over').hidden && performance.now() - shownAt < 500) return; // still clicking to attack as the fight ended
  audio ??= new AudioContext(); void audio.resume();
  $('go').blur();
  if (net) { net.rematch(); return; }
  if (joining) return;
  const n = new NetGame(), again = inDungeon ? 'Try again' : 'Find a fight';
  n.lag = +field('lag').value; n.jitter = +field('jitter').value;
  n.onEvent = e => arena.event(e);
  n.onItems = items => { if (net === n) showItems(items); };
  n.onClose = () => { if (net !== n) return; net = null; closeMenu(); show('Connection lost', 'Check that the server is still running.', again); };
  joining = n;
  show('Connecting', '', '');
  try {
    await n.connect(SERVER, undefined, inDungeon ? 'dungeon' : 'arena', biome);
    if (joining !== n) { void n.leave(); return; }
    joining = null; net = n;
  } catch (e) {
    console.error(e);
    if (joining !== n) return;
    joining = null;
    const code = (e as { code?: number }).code;
    if (code === ALREADY_PLAYING) show('Already playing', 'This character is playing in another window. Leave that one first.', again);
    else if (code === AUTH_FAILED) show('Signed out', 'Your session has ended. Reload the page and sign in again.', '');
    else show('No server found', 'Start it with "npm run dev", then try again.', again);
  }
}
for (const id of ['lag', 'jitter']) field(id).oninput = () => {
  $(id + '-o').textContent = field(id).value + ' ms';
  if (net) net[id as 'lag' | 'jitter'] = +field(id).value;
};
setInterval(() => { $('net').textContent = net ? `Measured round trip: ${Math.round(net.ping)} ms at ${TPS} steps a second.` : 'Not connected.'; }, 500);

function leaveArena() {
  const active = net;
  net = joining = null;
  closeMenu();
  show('Ready to fight', `Playing as ${characterName}. Find another player to begin.`, 'Find a fight');
  return active?.leave().catch(error => console.error('Could not leave the game.', error));
}

function openGame(dungeon: boolean) {
  setStage('game');
  inDungeon = dungeon;
  $('p1').hidden = $('arena-help').hidden = dungeon;
  $('dungeon-bar').hidden = $('dungeon-help').hidden = $('dungeon-xp').hidden = $('dungeon-loot').hidden = !dungeon;
  $('open-menu').hidden = true; // until the dungeon has loaded
  $('dungeon-seed').textContent = $('dungeon-loot').textContent = '';
  // The canvas had no size while its page was hidden, and refresh() alone does not measure again.
  game.scale.getParentBounds();
  game.scale.refresh();
}
$('enter-arena').onclick = () => { openGame(false); $('go').focus(); };
for (const [id, where] of [['enter-dungeon', 'forest'], ['enter-volcano', 'volcano']] as const) $(id).onclick = () => {
  biome = where;
  audio ??= new AudioContext(); void audio.resume();
  openGame(true);
  void play();
};
$('new-dungeon').onclick = () => { $('new-dungeon').blur(); if (!giveUpLoot()) return; if (menuOpen()) closeMenu(); void play(); };
const toMenu = () => {
  const phase = net?.snap?.phase;
  if (!inDungeon && (phase === 'count' || phase === 'fight') && !confirm('Leave now? You will lose this fight.')) return;
  if (inDungeon && !giveUpLoot()) return;
  const left = leaveArena();
  setStage('home');
  void refreshHome(left); // the server saves the result before it lets go
};
$('leave-arena').onclick = toMenu;
$('over-menu').onclick = () => { if (!net || performance.now() - shownAt >= 500) toMenu(); }; // not while still clicking to attack, as in play()

setupAccountUi(character => {
  characterName = character.name;
  renderHome(character);
  void leaveArena(); // start from a clean arena, whoever was signed in before
}, leaveArena);
