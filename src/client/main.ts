import * as Phaser from 'phaser';
import type { FightEvent } from '../shared/fight.js';
import { makeDungeon, type Dungeon } from '../shared/dungeon.js';
import { gearOf, loadoutOf, type Gear } from '../shared/items.js';
import { DIRS, H, RULES, T, TPS, W, spawn, stepPlayer, type Input, type Player } from '../shared/rules.js';
import { setStage, setupAccountUi } from './account.js';
import { heroFrames, itemColors, room, stairs } from './art.js';
import { currentCharacter, refreshHome, renderHome } from './home.js';
import { NetGame } from './net.js';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement>(id);
const SERVER = import.meta.env.VITE_SERVER ?? `ws://${location.hostname}:2567`;
const AUTH_FAILED = 525; // Colyseus ErrorCode.AUTH_FAILED
const ALREADY_PLAYING = 409; // see src/server/index.ts
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let net: NetGame | null = null;
let joining: NetGame | null = null; // still connecting; cleared by signing out
let characterName = '';
// A walk through a random dungeon. Only this browser runs it, because nothing is won or saved there yet.
let walk: { dungeon: Dungeon; p: Player; gear: Gear; time: number; done: boolean } | null = null;

/* ---- keyboard and mouse ---- */
const KEYS: Record<string, string> = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', KeyJ: 'a', Space: 'a', KeyK: 'b', ShiftLeft: 'b', ShiftRight: 'b', Mouse0: 'a', Mouse2: 'b' };
const held = new Set<string>();
let tapped = false; // so a very quick tap is never missed
addEventListener('keydown', e => {
  if (!KEYS[e.code] || !$('over').hidden || (e.target as HTMLElement).tagName === 'INPUT') return;
  e.preventDefault(); held.add(e.code);
  if (KEYS[e.code] === 'a' && !e.repeat) tapped = true;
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
  const i = { x: +on('r') - +on('l'), y: +on('d') - +on('u'), attack: on('a') || tapped, block: on('b') };
  tapped = false;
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

/* ---- the arena ---- */
class Arena extends Phaser.Scene {
  heroes: Phaser.GameObjects.Image[] = [];
  under!: Phaser.GameObjects.Graphics; over!: Phaser.GameObjects.Graphics;
  banner!: Phaser.GameObjects.Text;
  backdrop!: Phaser.GameObjects.Image; exit!: Phaser.GameObjects.Image;
  lastPos = [{ x: 0, y: 0, still: 0 }, { x: 0, y: 0, still: 0 }];

  create() {
    this.textures.addCanvas('room', room());
    this.textures.addCanvas('stairs', stairs());
    this.backdrop = this.add.image(0, 0, 'room').setOrigin(0);
    this.exit = this.add.image(0, 0, 'stairs').setVisible(false);
    this.under = this.add.graphics().setDepth(5);
    this.heroes = [0, 1].map(i => this.add.image(0, 0, `${this.look(i, {})}-down-0`).setOrigin(0.5, 8 / 14).setVisible(false).setDepth(10));
    this.over = this.add.graphics().setDepth(500);
    this.banner = this.add.text(W / 2, 62, '', { fontFamily: '"Pixelify Sans", monospace', fontSize: '26px', color: '#f6e9dc', stroke: '#1d1024', strokeThickness: 5 }).setOrigin(0.5).setDepth(900);
  }

  // Draws a fighter's pictures the first time an outfit is seen. Returns the start of their names.
  look(i: number, { head, chest, hands, feet }: Gear) {
    const key = `hero${i}-${[head, chest, hands, feet].join()}`;
    if (!this.textures.exists(`${key}-down-0`)) {
      for (const [frame, c] of heroFrames(i, { head, chest, hands, feet })) this.textures.addCanvas(`${key}-${frame}`, c);
    }
    return key;
  }

  // Shows a dungeon, or the arena when there is none.
  place(d: Dungeon | null) {
    this.backdrop.setTexture('room');
    if (this.textures.exists('dungeon')) this.textures.remove('dungeon');
    if (d) { this.textures.addCanvas('dungeon', room(d.map)); this.backdrop.setTexture('dungeon'); }
    this.exit.setVisible(!!d).setPosition(d?.exit.x ?? 0, d?.exit.y ?? 0);
    this.cameras.main.setScroll(0, 0);
  }

  update(time: number, delta: number) {
    this.under.clear(); this.over.clear();
    this.heroes.forEach(h => h.setVisible(false));
    if (walk) { this.stroll(walk, time, delta); return; }
    net?.update(read);
    const s = net?.snap;
    if (net && s) for (let i = 0; i < 2; i++) {
      const p = i === net.slot ? net.mine : net.foe;
      if (p) this.fighter(i, p, s.gear[i] ?? {}, time, s.phase === 'over' && s.winner === 1 - i && p.hp <= 0);
    }
    this.banner.setText(s?.phase === 'count' ? String(Math.ceil(s.t / 50)) : '');
    hud();
  }

  stroll(w: NonNullable<typeof walk>, time: number, delta: number) {
    const { p, dungeon: { map, exit } } = w;
    w.time = Math.min(w.time + (delta * TPS) / 1000, 10);
    for (; w.time >= 1; w.time--) {
      if (w.done) continue;
      if (stepPlayer(p, read(), true, map)) beep(420, 0.08, 180, 'triangle');
      if (Math.hypot(p.x - exit.x, p.y - exit.y) < 10) {
        w.done = true;
        beep(300, 0.5, 900);
        show('You found the way out', 'The next dungeon will be different.', 'New dungeon');
        $('go').focus();
      }
    }
    this.fighter(0, p, w.gear, time, false);
    const follow = (at: number, view: number, size: number) => Math.round(Math.max(0, Math.min(size - view, at - view / 2)));
    this.cameras.main.setScroll(follow(p.x, W, map[0].length * T), follow(p.y, H, map.length * T));
  }

  fighter(i: number, p: Player, gear: Gear, time: number, dead: boolean) {
    if (dead) return;
    const x = Math.round(p.x), y = Math.round(p.y), last = this.lastPos[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) > 0.15) last.still = 0; else last.still++;
    last.x = p.x; last.y = p.y;
    const frame = last.still < 5 ? Math.floor(time / (p.blocking ? 190 : 110)) % 4 : 0;
    const flash = p.safe > 4 && Math.floor(time / 50) % 2 === 0;
    this.heroes[i].setTexture(`${this.look(i, gear)}-${p.face}-${frame}`).setPosition(x, y).setVisible(!flash).setDepth(10 + y / 10); // lower on screen is in front, but always below the gear at 500
    const back = p.face === 'up' ? this.under : this.over; // gear is behind you when you face away
    const px = (g: Phaser.GameObjects.Graphics, c: number, a: number, b: number, w: number, h: number) => g.fillStyle(c).fillRect(Math.round(a), Math.round(b), w, h);
    this.under.fillStyle(0x1b0e20, 0.3).fillRect(x - 6, y + 4, 12, 4);
    if (flash) return;
    const [dx, dy] = DIRS[p.face];
    const paint = (item: string | undefined, part: 'w' | 'g', plain: string) => parseInt((itemColors(item)?.[part] ?? plain).slice(1), 16);
    if (p.shield) {
      const up = p.blocking, w = dx ? 4 : 9;
      const sx = Math.round(x + dx * (up ? 8 : 5) + (dy && !up ? -6 * dy : 0)), sy = Math.round(y + dy * (up ? 6 : 2) + (dx ? 1 : 0));
      px(back, 0x1d1024, sx - (w >> 1) - 1, sy - 5, w + 2, 11);
      px(back, p.broken ? 0x6d5a6c : up ? paint(gear.shield, 'w', '#e7f2ee') : paint(gear.shield, 'g', '#9fc4bd'), sx - (w >> 1), sy - 4, w, 9);
      px(back, i ? 0x4793cf : 0xd8483c, sx - (w >> 1) + (dx ? 1 : 3), sy - 2, dx ? 2 : 3, 5);
    }
    const all = RULES.windup + RULES.active;
    if (p.swing && p.swing <= all + 4) {
      const a = Math.atan2(dy, dx) - 1.3 + Math.min(1, p.swing / all) * 2.4;
      for (let r = 6; r < 20; r++) px(back, r < 9 ? 0x7a3f2c : 0x1d1024, x + Math.cos(a) * r - 1, y + Math.sin(a) * r - 1, 3, 3);
      for (let r = 9; r < 20; r++) px(back, paint(gear.weapon, 'w', '#ffffff'), x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1);
    }
    if (p.stagger) for (let k = 0; k < 3; k++) {
      const a = time / 160 + k * 2.1;
      px(this.over, 0xf8e26a, x + Math.cos(a) * 8, y - 12 + Math.sin(a) * 3, 2, 2);
    }
  }

  burst(p: Player, color: number, text: string, shake: number) {
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.28, d = 12 + (k % 3) * 6;
      const dot = this.add.rectangle(p.x, p.y, 2, 2, color).setDepth(600);
      this.tweens.add({ targets: dot, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, alpha: 0, duration: 320, onComplete: () => dot.destroy() });
    }
    const t = this.add.text(p.x, p.y - 14, text, { fontFamily: '"Pixelify Sans", monospace', fontSize: '10px', color: '#' + color.toString(16).padStart(6, '0'), stroke: '#1d1024', strokeThickness: 2 }).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: t, y: t.y - 14, duration: 700, onComplete: () => t.destroy() });
    if (shake && !calm.matches) this.cameras.main.shake(100, shake);
  }

  event(e: FightEvent) {
    const p = net && (e.who === net.slot ? net.mine : net.foe);
    if (e.type === 'swing') beep(420, 0.08, 180, 'triangle');
    else if (e.type === 'start') beep(500, 0.2, 900);
    else if (e.type === 'end') beep(300, 0.5, net && e.who === net.slot ? 900 : 60);
    else if (p && e.type === 'hurt') { this.burst(p, 0xff9a8a, `-${e.n}`, 0.008); beep(180, 0.18, 60, 'sawtooth'); }
    else if (p && e.type === 'block') { this.burst(p, 0xf8e26a, 'BLOCK', 0.004); beep(900, 0.12, 500); }
    else if (p && e.type === 'break') { this.burst(p, 0xffffff, 'GUARD BREAK', 0.01); beep(700, 0.35, 80); }
  }
}

const arena = new Arena('arena');
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: W, height: H, pixelArt: true, backgroundColor: '#1b0e20', banner: false,
  scale: { mode: Phaser.Scale.FIT }, input: { keyboard: false }, audio: { noAudio: true }, scene: arena,
});

/* ---- page around the game ---- */
function hud() {
  const s = net?.snap;
  for (let i = 0; i < 2; i++) {
    const p = s?.players[i], box = $(`p${i}`), set = (q: string, v: number) => { box.querySelector<HTMLElement>(q)!.style.width = v * 100 + '%'; };
    const name = s?.names[i] ?? (i ? 'Blue' : 'Red');
    box.querySelector('.who')!.textContent = name + (net && net.slot === i ? ' (you)' : '') + (p ? `, level ${p.level}` : '');
    box.querySelector('.hp')!.textContent = p ? `${p.hp} / ${p.max}` : '';
    set('.bar i', p ? p.hp / p.max : 0); set('.guard i', p?.shield ? p.guard / RULES.guard : 0);
    box.querySelector('.guard')!.classList.toggle('broken', !!p?.broken);
  }
  if (!net || !s) return;
  const me = net.slot, result = s.winner < 0 ? 'Draw' : s.winner === me ? 'You win' : 'You lost';
  const [title, text, button] =
    s.phase === 'wait' ? ['Waiting for an opponent', 'The fight starts when another player joins.', '']
    : s.phase !== 'over' ? ['', '', '']
    : s.left ? [result, 'Your opponent left. Waiting for the next one.', '']
    : [result, s.ready[me] ? 'Waiting for the other player.' : s.ready[1 - me] ? 'The other player wants a rematch.' : '', s.ready[me] ? '' : 'Rematch'];
  show(title, text, button);
}
function show(title: string, text: string, button: string) {
  const o = $('over');
  if (o.hidden !== !title) { o.hidden = !title; held.clear(); }
  $('title').textContent = title; $('text').textContent = text;
  const b = $('go'); if (b.textContent !== button && button) b.textContent = button; b.hidden = !button;
}

$('go').onclick = async () => {
  audio ??= new AudioContext(); void audio.resume();
  $('go').blur();
  if (walk) { startWalk(); return; }
  if (net) { net.rematch(); return; }
  const n = new NetGame();
  n.lag = +field('lag').value; n.jitter = +field('jitter').value;
  n.onEvent = e => arena.event(e);
  n.onClose = () => { if (net !== n) return; net = null; show('Connection lost', 'Check that the server is still running.', 'Find a fight'); };
  joining = n;
  show('Connecting', '', '');
  try {
    await n.connect(SERVER);
    if (joining !== n) { void n.leave(); return; }
    joining = null; net = n;
  } catch (e) {
    console.error(e);
    if (joining !== n) return;
    joining = null;
    const code = (e as { code?: number }).code;
    if (code === ALREADY_PLAYING) show('Already playing', 'This character is in an arena in another window. Leave that one first.', 'Find a fight');
    else if (code === AUTH_FAILED) show('Signed out', 'Your session has ended. Reload the page and sign in again.', '');
    else show('No server found', 'Start it with "npm run dev", then try again.', 'Find a fight');
  }
};
for (const id of ['lag', 'jitter']) field(id).oninput = () => {
  $(id + '-o').textContent = field(id).value + ' ms';
  if (net) net[id as 'lag' | 'jitter'] = +field(id).value;
};
setInterval(() => { $('net').textContent = net ? `Measured round trip: ${Math.round(net.ping)} ms at ${TPS} steps a second.` : 'Not connected.'; }, 500);

function leaveArena() {
  const active = net;
  net = joining = null;
  if (walk) { walk = null; arena.place(null); }
  held.clear();
  show('Ready to fight', `Playing as ${characterName}. Find another player to begin.`, 'Find a fight');
  return active?.leave().catch(error => console.error('Could not leave the arena.', error));
}

function openGame(dungeon: boolean) {
  setStage('game');
  for (const id of ['hud', 'connection', 'block-help']) $(id).hidden = dungeon;
  $('dungeon-bar').hidden = !dungeon;
  // The canvas had no size while its page was hidden, and refresh() alone does not measure again.
  game.scale.getParentBounds();
  game.scale.refresh();
}
function startWalk() {
  const c = currentCharacter(), dungeon = makeDungeon(1 + Math.floor(Math.random() * 999_999));
  walk = { dungeon, p: { ...spawn(0, loadoutOf(c)), ...dungeon.start, face: 'down' }, gear: gearOf(c.items), time: 0, done: false };
  arena.place(dungeon);
  $('dungeon-seed').textContent = `Dungeon number ${dungeon.seed}. Find the stairs.`;
  show('', '', '');
}
$('enter-arena').onclick = () => { openGame(false); $('go').focus(); };
$('enter-dungeon').onclick = () => {
  audio ??= new AudioContext(); void audio.resume();
  openGame(true);
  startWalk();
};
$('new-dungeon').onclick = () => { $('new-dungeon').blur(); startWalk(); };
$('leave-arena').onclick = () => {
  const phase = net?.snap?.phase;
  if ((phase === 'count' || phase === 'fight') && !confirm('Leave now? You will lose this fight.')) return;
  const left = leaveArena();
  setStage('home');
  void Promise.resolve(left).then(refreshHome); // the server saves the result before it lets go
};

setupAccountUi(character => {
  characterName = character.name;
  renderHome(character);
  void leaveArena(); // start from a clean arena, whoever was signed in before
}, leaveArena);
