// What a character wears and carries, with a comparison before every change.
// The main page and the dungeon's gear menu each have one.
import { gearOf, gearRarity, itemKind, itemStats, loadoutOf, luckOf, moveItem, perksOf, SLOTS, slotsFor, wornItems, type Gear, type GearRarity, type ItemKind, type ItemType, type Perks, type Rarity, type RunItem, type Slot } from '../shared/items.js';
import { TPS, stats } from '../shared/rules.js';
import { itemIcon, portrait, RARITY_COLORS } from './art.js';

const MIN_CELLS = 12, ROW = 6; // the backpack has no limit; it only never looks smaller than this
const SLOT_NAMES: Record<Slot, string> = {
  head: 'Head', chest: 'Chest', hands: 'Hands', feet: 'Feet',
  weapon: 'Weapon', shield: 'Shield', accessory1: 'Accessory', accessory2: 'Accessory', usable: 'Item',
};
const TYPE_NAMES: Record<ItemType, string> = {
  head: 'Helmet', chest: 'Chest piece', hands: 'Gloves', feet: 'Boots',
  weapon: 'Weapon', shield: 'Shield', accessory: 'Accessory', usable: 'Usable item',
};
const STATS = [['Health', 'hp'], ['Attack', 'atk'], ['Defense', 'def']] as const;

function el(tag: string, className = '', ...children: (Node | string)[]) {
  const e = document.createElement(tag);
  e.className = className; e.append(...children);
  return e;
}
// style.css draws anything marked with this in the rarity's color.
function tint<T extends HTMLElement>(e: T, rarity: Rarity) { e.classList.add('tinted'); e.style.setProperty('--rarity', RARITY_COLORS[rarity]); return e; }
const percent = (n: number) => `${Math.round(n * 100)}%`;
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
type Effects = Partial<Perks> & { speed?: number; endless?: boolean; phase?: boolean };
const PERKS: [keyof Effects, (n: number) => string][] = [
  ['endless', () => 'unlimited health'],
  ['speed', n => `${n} times the speed`],
  ['phase', () => 'you walk through trees, plants, walls and everything else'],
  ['leech', n => `${n} health back with each sword hit`],
  ['thorns', n => `${n} damage to monsters that hit you or your shield`],
  ['crit', n => `${percent(n)} chance of double damage`],
  ['xp', n => `${percent(n)} more XP`],
  ['heal', n => `an extra ${percent(n)} of your full health back for each beetle you beat, less for smaller monsters`],
  ['hearts', n => `${n} extra health from each heart`],
  ['regen', n => `${n} health every 10 seconds`],
  ['revive', () => 'a second life, once per dungeon'],
  ['slay', () => 'every monster falls to one hit'],
];
// What one effect does, or nothing if the gear does not have it.
const perk = (of: Effects, [key, text]: (typeof PERKS)[number]) => { const n = Number(of[key] ?? 0); return n > (key === 'speed' ? 1 : 0) ? text(n) : ''; };
export const bonus = (k: ItemKind) => {
  const added = STATS.filter(([, s]) => k[s]).map(([label, s]) => `${signed(k[s]!)} ${label.toLowerCase()}`).join(', ');
  const special = PERKS.map(p => perk(k, p)).filter(Boolean).join(', ');
  const used = k.use && `When used: ${k.use.court ? "takes you from the forest to the castle's courtyard" : `gives back ${percent(k.use.heal ?? 0)} of your full health`}, then recharges for ${k.use.wait / TPS} second${k.use.wait === TPS ? '' : 's'}`;
  return [added, used, special && `In dungeons: ${special}`].filter(Boolean).join('. ') || 'No bonus';
};
export const itemName = (key: string) => itemKind(key)?.name ?? 'Unknown item';

// Shorter words for the corner of the screen. The item's name already tells the rest.
const SHORT: [keyof Effects, (n: number) => string][] = [
  ['endless', () => 'Unlimited health'],
  ['speed', n => `${n}x speed`],
  ['phase', () => 'Walk through everything'],
  ['leech', n => `+${n} health per hit`],
  ['thorns', n => `+${n} thorns`],
  ['crit', n => `+${percent(n)} double damage`],
  ['xp', n => `+${percent(n)} XP`],
  ['heal', n => `+${percent(n)} health per beetle`],
  ['hearts', n => `+${n} health per heart`],
  ['regen', n => `+${n} health every 10s`],
  ['revive', () => '1 second life per dungeon'],
  ['slay', () => 'One-hit kills'],
];
// The names of a fighter's gear that is not common, in the colors of their rarity, then what everything they wear adds up to. Effects do nothing in the arena.
export function wornText(gear: Gear, rarity: GearRarity, inDungeon: boolean) {
  const items = wornItems(gear, rarity);
  const list = (className: string, label: string, rows: HTMLElement[]) => {
    const ul = el('ul', className, ...rows);
    ul.setAttribute('aria-label', label);
    return rows.length ? [ul] : [];
  };
  const names = items.flatMap(i => { const kind = itemKind(i.key); return kind && i.rarity !== 'common' ? [tint(el('li', '', kind.name), i.rarity)] : []; });
  const all = { ...loadoutOf({ level: 1, items }), ...perksOf(items) };
  const bonuses = STATS.filter(([, s]) => all[s]).map(([label, s]) => el('li', all[s] < 0 ? 'minus' : '', `${signed(all[s])} ${label.toLowerCase()}`));
  if (inDungeon) bonuses.push(...SHORT.map(p => perk(all, p)).filter(Boolean).map(text => el('li', '', text)));
  return [...list('', 'Special gear worn', names), ...list('bonuses', 'Bonuses from all gear', bonuses)];
}

type Owner = { level: number; items: RunItem[]; hearts?: number }; // hearts: maximum health added by hearts in this dungeon

export class GearView {
  busy = false; // waiting for the server, so nothing can be changed
  private owner: Owner = { level: 1, items: [] };
  private selected: string | null = null;

  // Fills the elements whose ids start with this prefix, such as home-backpack.
  // change asks the server to move an item to a slot, or to the backpack.
  constructor(private prefix: string, private empty: string, private change: (item: RunItem, to: Slot | null) => void) {}

  show(owner: Owner) { this.owner = owner; this.render(); }
  clear() { this.selected = null; this.busy = false; this.say(''); }
  say(text: string) { this.part('message').textContent = text; }
  focus(id: string) { this.find(id)?.focus({ preventScroll: true }); }

  render() {
    const { level, items } = this.owner, base = this.stats([]), now = this.stats(items);
    const focused = (document.activeElement as HTMLElement | null)?.dataset.item;
    this.part('portrait').replaceChildren(portrait(gearOf(items), gearRarity(items).weapon));
    this.part('level').textContent = `Level ${level}`;
    this.part('stats').replaceChildren(...STATS.map(([label, k]) => {
      const extra = now[k] - base[k];
      return el('div', '', el('dt', '', label), el('dd', '', String(now[k])), el('dd', 'extra', extra ? `${signed(extra)} from gear` : ''));
    }), el('div', '', el('dt', '', 'Mana'), el('dd', '', String(now.mana)), el('dd', 'extra', '')));
    for (const [list, slots] of [['armor', SLOTS.slice(0, 4)], ['hands', SLOTS.slice(4, 8)], ['usable', SLOTS.slice(8)]] as const) {
      this.part(list).replaceChildren(...slots.map(slot => {
        const item = this.wornIn(slot);
        const cell = item ? this.button(item, `${SLOT_NAMES[slot]}: ${itemName(item.key)}`) : el('span', 'slot');
        return el('li', '', cell, el('span', 'slot-name', SLOT_NAMES[slot], ...(item ? [] : [el('span', 'sr-only', ': empty')])));
      }));
    }
    const bag = items.filter(i => !i.slot);
    const cells: HTMLElement[] = bag.map(i => this.button(i, itemName(i.key)));
    while (cells.length < MIN_CELLS || cells.length % ROW) cells.push(el('span', 'slot'));
    this.part('backpack').replaceChildren(...cells);
    this.part('count').textContent = bag.length === 1 ? '1 item' : `${bag.length} items`;
    this.detail(bag.length);
    if (focused) this.focus(focused);
  }

  private part(name: string) { return document.getElementById(`${this.prefix}-${name}`) as HTMLElement; }
  private find(id: string) {
    return ['armor', 'hands', 'usable', 'backpack'].map(p => this.part(p).querySelector<HTMLElement>(`[data-item="${id}"]`)).find(Boolean);
  }
  private wornIn(slot: Slot) { return this.owner.items.find(i => i.slot === slot); }
  private stats(items: RunItem[]) {
    const { level, hearts = 0 } = this.owner, s = stats(level, loadoutOf({ level, items }));
    return { ...s, hp: s.hp + hearts };
  }

  private button(item: RunItem, name: string) {
    const label = `${name}, ${item.rarity}${item.found ? ' (lost if you die)' : ''}`;
    const b = tint(el('button', item.found ? 'slot found' : 'slot', itemIcon(item.key)) as HTMLButtonElement, item.rarity);
    b.type = 'button'; b.dataset.item = item.id; b.title = label;
    b.setAttribute('aria-label', label);
    b.setAttribute('aria-pressed', String(item.id === this.selected));
    b.onclick = () => {
      this.selected = item.id === this.selected ? null : item.id;
      this.say(''); this.render();
      if (this.selected) this.part('detail').scrollIntoView({ block: 'nearest' }); // on phones it can be off screen
    };
    return b;
  }

  // What would change if this item moved to a slot, or to the backpack.
  private effect(item: RunItem, to: Slot | null) {
    const { items, level } = this.owner, moved = moveItem(items, item.id, to) ?? items, now = this.stats(items), after = this.stats(moved);
    const changes = STATS.filter(([, k]) => now[k] !== after[k]).map(([label, k]) => `${label} ${now[k]} → ${after[k]}`);
    const effects = (all: RunItem[]): Effects => ({ ...loadoutOf({ level, items: all }), ...perksOf(all) });
    const had = effects(items), has = effects(moved);
    for (const p of PERKS) {
      const old = perk(had, p), next = perk(has, p);
      if (old !== next) changes.push(!old ? `You gain ${next}` : !next ? `You lose ${old}` : `You get ${next}, not ${old}`);
    }
    const carried = (all: RunItem[]) => all.find(i => i.slot === 'usable')?.key, old = carried(items), next = carried(moved);
    if (old !== next) changes.push(!next ? `You can no longer use ${itemName(old!)}` : `Q or the middle mouse button will use ${itemName(next)}${old ? `, not ${itemName(old)}` : ''}`);
    if (item.slot === 'shield' && !to) changes.push('You will not be able to block');
    return changes.length ? changes.join('. ') : 'Your stats stay the same.';
  }

  private detail(carried: number) {
    const item = this.owner.items.find(i => i.id === this.selected), kind = item && itemStats(item);
    if (!item || !kind) {
      this.part('detail').replaceChildren(el('p', 'note', item ? 'This item is not in the game any more.'
        : carried ? 'Select an item to see what it does.' : this.empty));
      return;
    }
    const parts: HTMLElement[] = [tint(el('h3', '', kind.name), item.rarity), el('p', 'note', `${item.rarity[0].toUpperCase()}${item.rarity.slice(1)} ${TYPE_NAMES[kind.type].toLowerCase()}. ${bonus(kind)}.`)];
    if (kind.chest !== false) parts.push(el('p', 'note', `Luck ${luckOf(item)} of 100. The higher it is, the easier this is to find in chests.`));
    if (item.found) parts.push(el('p', 'at-risk', 'You can wear this now, but you lose it if you die or leave before taking the stairs in the castle.'));
    const option = (text: string, to: Slot | null) => {
      const b = el('button', '', text) as HTMLButtonElement;
      b.type = 'button'; b.disabled = this.busy; b.onclick = () => { if (!this.busy) this.change(item, to); };
      parts.push(el('p', '', this.effect(item, to)), b);
    };
    if (item.slot === 'weapon') parts.push(el('p', '', 'You always need a weapon. Equip another one to swap it.'));
    else if (item.slot) option('Take off', null);
    else {
      // With both accessory slots full, choose which one to replace.
      const slots = slotsFor(kind.type), free = slots.find(s => !this.wornIn(s));
      if (free || slots.length === 1) option('Equip', free ?? slots[0]);
      else for (const s of slots) option(`Swap with ${itemName(this.wornIn(s)!.key)}`, s);
    }
    this.part('detail').replaceChildren(...parts);
  }
}
